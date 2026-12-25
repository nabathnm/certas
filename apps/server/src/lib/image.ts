export function imageType(data: Buffer): 'png' | 'jpg' | null {
  if (data.length > 8 && data.readUInt32BE(0) === 0x89504e47) return 'png'
  if (data.length > 3 && data[0] === 0xff && data[1] === 0xd8 && data[2] === 0xff) return 'jpg'
  return null
}
