# Mencetak satu JPEG 4R lalu menunggu sampai keluar dari antrean Windows.
# Exit 0 = berhasil. Exit 1 = gagal, baris terakhir stdout berisi alasannya.
param(
  [Parameter(Mandatory = $true)][string]$File4R,
  [string]$PrinterName = '',
  [int]$Copies = 1,
  [string]$OutputFile = '',
  [int]$TimeoutSeconds = 150
)
$ErrorActionPreference = 'Stop'
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8

function Exit-WithFailure([string]$Message) {
  [Console]::Out.WriteLine($Message)
  exit 1
}

try {
  Add-Type -AssemblyName System.Drawing
  $doc = New-Object System.Drawing.Printing.PrintDocument
  if ($PrinterName) { $doc.PrinterSettings.PrinterName = $PrinterName }
  if (-not $doc.PrinterSettings.IsValid) { Exit-WithFailure 'Printer tidak ditemukan' }
  $name = $doc.PrinterSettings.PrinterName

  $info = Get-CimInstance Win32_Printer | Where-Object { $_.Name -eq $name }
  if ($info.WorkOffline) { Exit-WithFailure "Printer '$name' sedang offline" }
  # 4 kertas habis, 6 tinta habis, 7 penutup terbuka, 8 macet, 9 offline, 10 perlu servis
  if ($info.DetectedErrorState -in 4, 6, 7, 8, 9, 10) {
    Exit-WithFailure "Printer '$name' bermasalah (kode $($info.DetectedErrorState))"
  }
  if ($info.PortName -eq 'PORTPROMPT:' -and -not $OutputFile) {
    Exit-WithFailure "'$name' bukan printer fisik. Isi PRINTER_NAME di berkas .env"
  }

  $jobName = "Certamen $([guid]::NewGuid().ToString('N'))"
  $doc.DocumentName = $jobName
  $doc.PrintController = New-Object System.Drawing.Printing.StandardPrintController
  $doc.PrinterSettings.Copies = $Copies
  if ($OutputFile) {
    $doc.PrinterSettings.PrintToFile = $true
    $doc.PrinterSettings.PrintFileName = $OutputFile
  }

  # Satuan 1/100 inci. Pakai ukuran 4x6 milik driver bila ada.
  $paper = $doc.PrinterSettings.PaperSizes |
    Where-Object { [Math]::Abs($_.Width - 400) -le 8 -and [Math]::Abs($_.Height - 600) -le 8 } |
    Select-Object -First 1
  if (-not $paper) { $paper = New-Object System.Drawing.Printing.PaperSize('4R', 400, 600) }
  $doc.DefaultPageSettings.PaperSize = $paper
  $doc.DefaultPageSettings.Landscape = $false
  $doc.DefaultPageSettings.Margins = New-Object System.Drawing.Printing.Margins(0, 0, 0, 0)

  $image = [System.Drawing.Image]::FromFile($File4R)
  $doc.add_PrintPage({
    param($source, $e)
    $e.Graphics.InterpolationMode = 'HighQualityBicubic'
    $e.Graphics.TranslateTransform(-$e.PageSettings.HardMarginX, -$e.PageSettings.HardMarginY)
    $e.Graphics.DrawImage($image, 0, 0, $e.PageBounds.Width, $e.PageBounds.Height)
    $e.HasMorePages = $false
  })
  try { $doc.Print() } finally { $image.Dispose(); $doc.Dispose() }
  if ($OutputFile) { exit 0 }

  $deadline = (Get-Date).AddSeconds($TimeoutSeconds)
  while ($true) {
    $job = Get-PrintJob -PrinterName $name | Where-Object { $_.DocumentName -eq $jobName }
    if (-not $job) { exit 0 }
    $status = "$($job.JobStatus)"
    $failed = $status -match 'Error|Offline|PaperOut|Blocked|UserIntervention'
    if ($failed -or (Get-Date) -gt $deadline) {
      # Dihapus agar tidak ikut tercetak dobel ketika operator mencetak ulang.
      $job | Remove-PrintJob
      if ($failed) { Exit-WithFailure "Printer '$name': $status" }
      Exit-WithFailure "Printer '$name' tidak selesai dalam $TimeoutSeconds detik"
    }
    Start-Sleep -Milliseconds 700
  }
} catch {
  Exit-WithFailure $_.Exception.Message
}
