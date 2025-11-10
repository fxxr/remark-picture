import type {ImageExtension, Options, Picture, PixelDensity} from './types.ts'
import type {Image, Node} from 'mdast'

export function isImageExtension(ext: string): ext is ImageExtension {
  return ext.length > 0 && [...ext].every(c => c === c.toLowerCase())
}

export function destructUrl(url: string): [string, string, ImageExtension | undefined] {
  const ext = getExtension(url)
  const lastSlashIndex = url.lastIndexOf('/')
  const lastDotIndex = url.lastIndexOf('.')
  const dir = lastSlashIndex === -1 ? '' : url.substring(0, lastSlashIndex + 1)
  const basename = url.substring(dir.length, lastDotIndex === -1 ? url.length : lastDotIndex)
  return [dir, basename, ext]
}

export function getExtension(url: string): ImageExtension | undefined {
  const lastDotIndex = url.lastIndexOf('.')
  if (lastDotIndex !== -1) {
    const ext: string = url.substring(lastDotIndex + 1).toLowerCase()
    if (isImageExtension(ext)) {
      return ext
    }
  }
}

export function replaceExtension(url: string, newExtension: ImageExtension) {
  const lastDotIndex = url.lastIndexOf('.')
  if (lastDotIndex !== -1) {
    return url.substring(0, lastDotIndex + 1) + newExtension
  }
  return `${url}.${newExtension}`
}

export function isImage(node: Node): node is Image {
  return node.type === 'image'
}

export function isPicture(obj: any): obj is Picture {
  return typeof obj === 'object' && 'type' in obj && obj.type === 'picture'
}

export function validateOptions(options: Options): void {
  if (typeof options.pixelDensity === 'number') {
    if (options.pixelDensity < 0.1 || options.pixelDensity > 10) {
      throw new Error("pixelDensity must be in range [0.1, 10]");
    }
  }
}

export function toPixelDensityArray(pixelDensity: number | PixelDensity[] | undefined): PixelDensity[] {
  if (pixelDensity) {
    return Array.isArray(pixelDensity) ? pixelDensity : [pixelDensity]
  }
  return [1]
}