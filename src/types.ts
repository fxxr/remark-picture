import type {Image, ImageData, Node, Parent} from 'mdast'

export interface PictureSource extends Node {
  type: 'pictureSource'
}

export type NonEmptyString = `${any}${string}`
export type ImageExtension = Lowercase<NonEmptyString>
export type MimeType = Lowercase<`image/${NonEmptyString}`>
export type MediaQuery = string

interface PictureData extends ImageData {}

export interface Picture extends Node, Parent {
  type: 'picture'
  data?: PictureData
}

declare module 'mdast' {
  interface ImageHProperties {
    src?: string
    srcset?: string
  }

  interface ImageData {
    hName?: string
    hProperties?: ImageHProperties
    hChildren?: Node[]
  }

  interface RootContentMap {
    picture: Picture,
    pictureSource: PictureSource,
  }
}

export type ImageFormatMapping = Record<ImageExtension, ImageExtension[]>
export interface PictureBuilder {
  setImagePixelDensity(pixelDensity: PixelDensity): PictureBuilder
  setImageUrlTemplate(imageUrlTemplate: string): PictureBuilder
  addSource(source: PictureSource): PictureBuilder
  addSourceWithExtension(imageExtension: ImageExtension, pixelDensity?: PixelDensity): PictureBuilder
  addSourceWithMedia(sourceUrlTemplate: string, ext: ImageExtension, pixelDensities: PixelDensity[], mediaQuery?: MediaQuery): PictureBuilder
  build(): Picture
}

export type DefaultImageToPicture = () => Picture | PictureBuilder | undefined
export type ImageToPicture = (image: Image, pictureBuilder: PictureBuilder, defaultConverter: DefaultImageToPicture) => Picture | PictureBuilder | undefined
export type PixelDensity = number
export type UrlValues = {dir: string, basename: string, originalExt: ImageExtension}
export type ReplacementValues = UrlValues & {ext: ImageExtension, basepath: string, pd: number}
export type Media = {
  [name: string]: {
    urlTemplate: string,
    query?: MediaQuery,
    pixelDensity?: PixelDensity | PixelDensity[] | undefined
  }
}
export type Options = {
  formatMapping?: ImageFormatMapping,
  imageToPicture?: ImageToPicture,
  media?: Media,
  pixelDensity?: PixelDensity,
  imageUrlTemplate?: string,
}