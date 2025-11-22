const MIME_TYPES: Record<ImageExtension, MimeType> = {
  jpg: 'image/jpeg',
  ...Object.fromEntries(['apng', 'avif', 'jpeg', 'jxl', 'gif', 'png', 'webp'].map(ext => [ext, `image/${ext}`]))
}

import type {
  ImageExtension,
  MediaQuery,
  MimeType,
  Options,
  Picture,
  PictureBuilder,
  PictureSource,
  PixelDensity,
  ReplacementValues,
  UrlValues
} from './types.ts'
import type {Image} from 'mdast'
import {destructUrl, replaceExtension} from './utils.ts'

export class PictureBuilderImpl implements PictureBuilder {
  private readonly image: Image
  private readonly sources: PictureSource[]
  private readonly urlValues: UrlValues
  private imageUrlTemplate: string | undefined
  private imagePixelDensity: PixelDensity = 1


  constructor(image: Image) {
    this.image = image
    this.sources = []
    this.urlValues = getUrlValues(image.url)
    this.imageUrlTemplate = undefined
  }

  applyOptions(options: Options): PictureBuilder {
    if (options.pixelDensity) {
      this.setImagePixelDensity(options.pixelDensity)
    }
    if (options.imageUrlTemplate) {
      this.setImageUrlTemplate(options.imageUrlTemplate)
    }
    return this
  }

  addSource(source: PictureSource): PictureBuilder {
    this.sources.push(source)
    return this
  }

  setImagePixelDensity(pixelDensity: number): PictureBuilder {
    this.imagePixelDensity = pixelDensity
    return this
  }

  setImageUrlTemplate(imageUrlTemplate: string): PictureBuilder {
    this.imageUrlTemplate = imageUrlTemplate
    return this
  }

  addSourceWithExtension(imageExtension: ImageExtension, pixelDensity: PixelDensity = 1): PictureBuilder {
    const source = createSourceForImage(this.image, imageExtension, pixelDensity)
    return this.addSource(source)
  }

  addSourceWithMedia(urlTemplate: string, ext: ImageExtension, pixelDensities: PixelDensity[], mediaQuery?: MediaQuery): PictureBuilder {
    const sourceUrls = getSourceUrls(urlTemplate, ext, pixelDensities, this.urlValues)
    const srcset = sourceUrls.join(', ')
    const source = createSource(srcset, ext, mediaQuery)
    return this.addSource(source)
  }

  build(): Picture {
    const image = structuredClone(this.image)
    if (this.imageUrlTemplate) {
      const sourceUrls = getSourceUrls(this.imageUrlTemplate, this.urlValues.originalExt, [this.imagePixelDensity], this.urlValues)
      if (sourceUrls.length > 0) {
        image.data ??= {}
        image.data.hProperties ??= {}
        if (sourceUrls.length === 1) {
          if (this.imagePixelDensity > 1) {
            image.data.hProperties.srcset = sourceUrls[0]
            image.data.hProperties.src = undefined
          }
          else {
            image.data.hProperties.src = sourceUrls[0]
          }
        }
        else if (sourceUrls.length > 1) {
          image.data.hProperties.srcset = sourceUrls.join(', ')
          image.data.hProperties.src = undefined
        }
      }
    }
    if (!image.data?.hProperties?.srcset) {
      applyPixelDensity(image, this.imagePixelDensity)
    }

    return {
      type: 'picture',
      data: {
        hName: 'picture'
      },
      children: [
        ...this.sources,
        image
      ]
    }
  }
}

function createSource(srcset: string, ext: ImageExtension, media?: string): PictureSource {
  const mimeTypeProp = MIME_TYPES[ext] ? {type: MIME_TYPES[ext]} : {}
  const mediaProp = typeof media === 'string' ? {media} : {}
  return {
    type: 'pictureSource',
    data: {
      hName: 'source',
      hProperties: {
        srcset,
        ...mediaProp,
        ...mimeTypeProp,
      }
    }
  }
}

function createSourceForImage(image: Image, ext: ImageExtension, pixelDensity: number): PictureSource {
  const srcset = appendPixelDensity(pixelDensity, replaceExtension(image.url, ext))
  return createSource(srcset, ext)
}

function getSourceUrls(urlTemplate: string, ext: ImageExtension, pixelDensities: PixelDensity[], urlValues: UrlValues) {
  const {dir, basename, originalExt} = urlValues
  const sourceUrls: string[] = []
  const basepath = `${dir}${basename}`
  for (const pd of pixelDensities) {
    const src = replaceValues(urlTemplate, {dir, basename, basepath, originalExt, ext, pd})
    sourceUrls.push(appendPixelDensity(pd, src))
  }
  return sourceUrls
}

function applyPixelDensity(image: Image, pixelDensity: PixelDensity = 1): Image {
  if (pixelDensity !== 1) {
    image.data ??= {}
    image.data.hProperties ??= {}
    image.data.hProperties.src = undefined
    image.data.hProperties.srcset = `${image.url} ${pixelDensity}x`
  }
  return image
}

function replaceValues(urlTemplate: string, replacementValues: ReplacementValues): string {
  let result = urlTemplate
  for (const [key, value] of Object.entries(replacementValues)) {
    result = result.replaceAll(`{${key}}`, String(value))
  }
  return result
}

function getUrlValues(url: string) {
  const [dir, basename, originalExt] = destructUrl(url)
  return {dir, basename, originalExt: originalExt ?? 'png'}
}

export function appendPixelDensity(pixelDensity: number, url: string): string {
  return url + (pixelDensity !== 1 ? ` ${pixelDensity}x` : '')
}