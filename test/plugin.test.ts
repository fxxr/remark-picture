import {test, expect} from 'vitest'
import fs from 'fs'
import path from 'path'
import {unified} from 'unified'
import remarkParse from 'remark-parse'
import remarkRehype from 'remark-rehype'
import rehypeStringify from 'rehype-stringify'
import {parse as parseHtml} from 'node-html-parser'
import remarkPicture from '../src/index'
import type {Image} from 'mdast'
import type {PictureBuilder, ConvertFn, ImageToPicture, Options} from '../src'


function normalizeHtml(html: string): string {
  const parsed = parseHtml(html)
  return parsed.removeWhitespace().toString()
}

function checkEqual(md: string, html: string, options?: Options): void {
  const convertedToHtml = mdToHtml(md, options)
  expect(normalizeHtml(convertedToHtml)).eq(normalizeHtml(html))
}

function mdToHtml(md: string, options?: Options): string {
  const {value} = unified().
    use(remarkParse).
    use(remarkPicture, options).
    use(remarkRehype).
    use(rehypeStringify).
    processSync(md)
  return String(value)
}

function checkTestCase(testCase: string, options?: Options) {
  return () => {
    const md = String(fs.readFileSync(path.join(__dirname, `fixtures/${testCase}.md`)))
    const html = String(fs.readFileSync(path.join(__dirname, `fixtures/${testCase}.html`)))
    checkEqual(md, html, options)
  }
}

const mediaBasic = {
  wide: {
    query: '(width >= 800px)',
    urlTemplate: '{basename}-wide.{ext}',
  },
  medium: {
    query: '(width >= 600px)',
    urlTemplate: '{basename}-medium.{ext}',
  },
}

const mediaDevices = {
  mobile: {
    query: '(max-width: 480px)',
    urlTemplate: '{dir}mobile/{basename}-{pd}x.{ext}',
    pixelDensity: [2, 3]
  },
  tablet: {
    query: '(min-width: 481px) and (max-width: 1024px)',
    urlTemplate: '{dir}tablet/{basename}-{pd}x.{ext}',
    pixelDensity: 2
  },
  desktop: {
    query: '(min-width: 481px)',
    urlTemplate: '{basepath}.{ext}'
  }
}

const adaptiveOpts: Options = {
  formatMapping: {png: ['webp']},
  media: {
    mobile: {
      query: '(max-width: 480px)',
      urlTemplate: '{dir}mobile/{basename}-{pd}x.{ext}',
      pixelDensity: [2, 3]
    },
    desktop: {
      query: '(min-width: 481px)',
      urlTemplate: '{basepath}.{ext}'
    }
  }
}

const mediaBasicOpts: Options = {
  media: mediaBasic,
  formatMapping: {png: ['png']},
  imageUrlTemplate: '{basename}-narrow.{ext}'
}

const customAndDefaultConverter: ImageToPicture = (image: Image, convert: ConvertFn, b: PictureBuilder) => {
  if (image.url.startsWith('custom-images/')) {
    b.setImageUrlTemplate('images/desktop/{basename}.{ext}')
    b.addSourceWithMedia('images/mobile/{basename}-{pd}x.{ext}', 'webp', [2, 3], '(max-width: 480px)')
    b.addSourceWithMedia('images/desktop/{basename}.{ext}', 'webp', [1], '(min-width: 481px)')
    return b
  }
  else {
    return convert()
  }
}

const customMediaConverter: ImageToPicture = (image: Image, convert: ConvertFn) => {
  if (image.url.startsWith('adaptive-images/')) {
    return convert(adaptiveOpts)
  }
  else {
    return convert()
  }
}

test('Basic', checkTestCase('basic'))
test('Inline', checkTestCase('inline'))
test('Customized', checkTestCase('custom', {formatMapping: {jpg: ['jxl', 'png']}}))
test('Common pixel density', checkTestCase('common_pixel_density', {pixelDensity: 2}))
test('Media Basic', checkTestCase('media_basic', mediaBasicOpts))
test('Media Devices', checkTestCase('media_devices', {media: mediaDevices}))
test('Media Default Density', checkTestCase('media_density', {...mediaBasicOpts, pixelDensity: 2}))
test('Custom and Default', checkTestCase('custom_and_default', {imageToPicture: customAndDefaultConverter}))
test('Custom Media', checkTestCase('custom_media', {imageToPicture: customMediaConverter, pixelDensity: 2}))