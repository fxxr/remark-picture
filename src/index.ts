import {visit} from 'unist-util-visit'
import type {Node, Parent, Root, Image} from 'mdast'
import type {ConvertFn, ImageExtension, ImageFormatMapping, Options, Picture, PictureBuilder, PixelDensity,} from './types'
import {destructUrl, isImage, isPicture, toPixelDensityArray, validateOptions} from './utils.ts'
import {PictureBuilderImpl} from './builder.ts'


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
  ConvertFn,
  Media,
  MediaQuery,
  MimeType,
  PictureBuilder,
  ImageExtension,
  PixelDensity
} from './types'

export default function remarkPicturePlugin(options: Options = {}) {
  validateOptions(options)

  return (tree: Root) => {
    visit(tree, 'image', (node: Node, index: number | undefined, parent: Parent | undefined) => {
      if (isImage(node) && typeof index === 'number') {
        const convert = getConvertFn(node)(options)
        if (convert) {
          const convertFn: ConvertFn = (customOptions?: Options) => {
            if (customOptions) {
              const customConvert = getConvertFn(node)(customOptions)
              return customConvert?.()
            }
            else {
              return convert()
            }
          }

          const picture: Picture | PictureBuilder | undefined =
            options.imageToPicture ?
              options.imageToPicture(node, convertFn, createBuilder(node, options)) :
              convert()

          if (picture) {
            const pictureNode: Picture = isPicture(picture) ? picture : picture.build()
            parent?.children.splice(index, 1, pictureNode)
          }
        }
      }
    })
  }
}

function createBuilder(image: Image, options: Options): PictureBuilder {
  return new PictureBuilderImpl(image).applyOptions(options)
}

function getConvertFn(image: Image): (options: Options) => () => PictureBuilder | undefined {
  return (options: Options) => () => {
    const opts = {...defaultOptions, ...options}
    const [, , imageExtension] = destructUrl(image.url)
    if (imageExtension) {
      const mapping: ImageFormatMapping = opts.formatMapping ?? defaultFormatMapping
      const sourceExtensions: ImageExtension[] | undefined = mapping[imageExtension]
      if (sourceExtensions) {
        const builder = new PictureBuilderImpl(image)
        if (opts.imageUrlTemplate) {
          builder.setImageUrlTemplate(opts.imageUrlTemplate)
        }
        if (opts.pixelDensity) {
          builder.setImagePixelDensity(opts.pixelDensity)
        }
        if (options.media) {
          for (const [, mediaValues] of Object.entries(options.media)) {
            const {query, urlTemplate, pixelDensity} = mediaValues
            const pixelDensities: PixelDensity[] = toPixelDensityArray(pixelDensity ?? options.pixelDensity)
            for (const ext of sourceExtensions) {
              builder.addSourceWithMedia(urlTemplate, ext, pixelDensities, query)
            }
          }
        }
        else {
          sourceExtensions.forEach(ext => builder.addSourceWithExtension(ext, options.pixelDensity))
        }
        return builder
      }
    }
  }
}