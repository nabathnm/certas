import { useRef, useState } from 'react'
import { DEFAULT_SLOTS, SLOT_COUNT, type Frame } from '@certamen/shared'
import { api, errorMessage, frameDesign } from '../../lib/api.ts'
import { BRAND } from '../../lib/compose.ts'
import { FramePaper } from '../../ui/FramePaper.tsx'
import { Button, ErrorNote, Stars, Title } from '../../ui/parts.tsx'
import { Screen } from '../../ui/Stage.tsx'
import { readDesign, type DesignFile } from './design-file.ts'
import { SlotEditor } from './SlotEditor.tsx'
import type { AdminCall } from './useAdminCall.ts'

const NEW_FRAME: Frame = {
  id: '',
  name: '',
  active: true,
  background: '#F8F6EF',
  labelColor: '#6E4B31',
  design: null,
  designOnTop: false,
  slots: DEFAULT_SLOTS,
}

export function FrameEditorScreen({ call, frame, onClose }: { call: AdminCall; frame: Frame | null; onClose: (savedId?: string) => void }) {
  const [draft, setDraft] = useState<Frame>(frame ?? NEW_FRAME)
  const [design, setDesign] = useState<DesignFile | null>(null)
  const [arranging, setArranging] = useState(false)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const fileInput = useRef<HTMLInputElement>(null)
  const matched = design?.holes.length === SLOT_COUNT
  const patch = (change: Partial<Frame>) => setDraft((d) => ({ ...d, ...change }))

  const pickFile = async (file: File | undefined) => {
    if (!file) return
    setError('')
    try {
      const next = await readDesign(file)
      setDesign(next)
      patch({ designOnTop: next.onTop, ...(next.holes.length === SLOT_COUNT && { slots: next.holes }) })
    } catch (err) {
      setError(errorMessage(err))
    }
  }

  const run = async (action: () => Promise<string | undefined>) => {
    setBusy(true)
    setError('')
    try {
      onClose(await action())
    } catch (err) {
      setError(errorMessage(err))
      setBusy(false)
    }
  }

  const save = () =>
    run(async () => {
      const { name, active, background, labelColor, slots } = draft
      const input = { name, active, background, labelColor, slots }
      let { id } = draft
      if (!id) {
        // Frame baru disembunyikan dari pengunjung sampai desainnya selesai diunggah.
        id = (await call((token) => api.createFrame({ ...input, active: active && !design }, token))).id
        // Disimpan ke draft supaya percobaan ulang setelah gagal unggah tidak membuat frame ganda.
        patch({ id })
        if (!design) return id
      }
      if (design) await call((token) => api.uploadDesign(id, design.blob, design.onTop, token))
      await call((token) => api.updateFrame(id, input, token))
      return id
    })

  return (
    <Screen name="atur-frame">
      <Stars />
      <Title x={430} y={142} rotate={-3}>
        Atur frame
      </Title>
      <input
        ref={fileInput}
        type="file"
        accept="image/png,image/jpeg"
        className="hidden"
        onChange={(e) => {
          void pickFile(e.target.files?.[0])
          e.target.value = ''
        }}
      />
      <Button x={430} y={300} size={30} tone="paper" onClick={() => fileInput.current?.click()} disabled={busy}>
        Unggah desain 4R
      </Button>
      <Button x={430} y={400} size={30} tone={arranging ? 'sun' : 'paper'} onClick={() => setArranging((a) => !a)} disabled={busy}>
        {arranging ? 'Selesai atur posisi' : 'Atur posisi 6 slot'}
      </Button>
      <Button x={430} y={500} size={30} tone="paper" onClick={() => patch({ active: !draft.active })} disabled={busy}>
        Aktif: {draft.active ? 'Ya' : 'Tidak'}
      </Button>
      {draft.id && (
        <Button
          x={430}
          y={600}
          size={30}
          tone="danger"
          disabled={busy}
          onClick={() => (confirmDelete ? void run(() => call((token) => api.deleteFrame(draft.id, token)).then(() => undefined)) : setConfirmDelete(true))}
        >
          {confirmDelete ? 'Yakin? Sentuh lagi untuk hapus' : 'Hapus frame'}
        </Button>
      )}
      <Button x={330} y={760} size={40} py={16} onClick={save} disabled={busy || !draft.name.trim()}>
        Simpan
      </Button>
      <Button x={560} y={760} size={40} py={16} tone="paper" onClick={() => onClose()} disabled={busy}>
        Batal
      </Button>
      <div className="absolute top-[110px] left-[880px]">
        <FramePaper frame={draft} width={420} designUrl={design?.url ?? (draft.id ? frameDesign(draft) : null)} label={BRAND}>
          {arranging && <SlotEditor slots={draft.slots} onChange={(slots) => patch({ slots })} />}
        </FramePaper>
      </div>
      <input
        aria-label="Nama frame"
        placeholder="Nama frame"
        maxLength={40}
        value={draft.name}
        onChange={(e) => patch({ name: e.target.value })}
        className="display absolute top-[765px] left-[880px] w-[420px] bg-paper px-4 py-3 text-center text-[28px] text-cocoa shadow-block placeholder:text-cocoa/50"
      />
      {design?.onTop && !error && (
        <p
          role="status"
          className={`absolute top-[860px] left-[720px] -translate-x-1/2 -translate-y-1/2 px-6 py-3 text-center text-[20px] font-medium whitespace-nowrap ${matched ? 'bg-paper text-cocoa' : 'bg-danger text-paper'}`}
        >
          {matched
            ? 'Posisi 6 slot sudah mengikuti lubang desain.'
            : `Ditemukan ${design.holes.length} lubang foto, bukan ${SLOT_COUNT}. Atur posisi slot secara manual.`}
        </p>
      )}
      {error && <ErrorNote y={860}>{error}</ErrorNote>}
    </Screen>
  )
}
