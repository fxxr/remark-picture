import {visit} from 'unist-util-visit'
import type {Node, Parent, Root} from 'mdast'
import type {DefaultImageToPicture, ImageExtension, ImageFormatMapping, Media, Options, Picture, PictureBuilder, PixelDensity,} from './types'
import {destructUrl, isImage, isPicture, toPixelDensityArray, validateOptions} from './utils.ts'
import {PictureBuilderImpl} from './builder.ts'


function imageToPictureConverter(media?: Media, commonPixelDensity?: PixelDensity): (sourceExtensions: ImageExtension[], b: PictureBuilder) => Picture | PictureBuilder | undefined {
  return (sourceExtensions: ImageExtension[], b: PictureBuilder) => {
    if (media) {
      for (const [, mediaValues] of Object.entries(media)) {
        const {query, urlTemplate, pixelDensity} = mediaValues
        const pixelDensities: PixelDensity[] = toPixelDensityArray(pixelDensity ?? commonPixelDensity)
        for (const ext of sourceExtensions) {
          b.addSourceWithMedia(urlTemplate, ext, pixelDensities, query)
        }
      }
    }
    else {
      sourceExtensions.forEach(ext => b.addSourceWithExtension(ext, commonPixelDensity))
    }
    return b
  }
}

const defaultFormatMapping: Record<ImageExtension, ImageExtension[]> = {
  png: ['avif', 'webp'],
  jpg: ['avif', 'webp'],
  jpeg: ['avif', 'webp'],
  gif: ['webp'],
  apng: ['webp'],
}

const defaultOptions: Options = {formatMapping: defaultFormatMapping}


export type {
  Options,
  ImageFormatMapping,
  ImageToPicture,
  DefaultImageToPicture,
  Media,
  MediaQuery,
  MimeType,
  PictureBuilder,
  ImageExtension,
  PixelDensity
} from './types'

export default function remarkPicturePlugin(options: Options = {}) {
  const opts = {...defaultOptions, ...options}
  validateOptions(opts)
  const mapping: ImageFormatMapping = opts.formatMapping ?? defaultFormatMapping
  const getConverter = () => imageToPictureConverter(opts.media, opts.pixelDensity)

  return (tree: Root) => {
    visit(tree, 'image', (node: Node, index: number | undefined, parent: Parent | undefined) => {
      if (isImage(node) && typeof index === 'number') {
        const [dir, basename, imageExtension] = destructUrl(node.url)
        if (imageExtension) {
          const sourceExtensions: ImageExtension[] | undefined = mapping[imageExtension]
          if (sourceExtensions) {
            const urlValues = {dir, basename, originalExt: imageExtension}
            const builder = new PictureBuilderImpl(node, urlValues)
            if (opts.imageUrlTemplate) {
              builder.setImageUrlTemplate(opts.imageUrlTemplate)
            }
            if (opts.pixelDensity) {
              builder.setImagePixelDensity(opts.pixelDensity ?? 1)
            }
            const defaultConverter: DefaultImageToPicture = () => getConverter()(sourceExtensions, builder)
            const picture: Picture | PictureBuilder | undefined = opts.imageToPicture ?
              opts.imageToPicture(node, builder, defaultConverter) :
              defaultConverter()

            if (picture) {
              const pictureNode: Picture = isPicture(picture) ? picture : picture.build()
              parent?.children.splice(index, 1, pictureNode)
            }
          }
        }
      }
    })
  }
}