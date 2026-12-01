// JXA helper for macOS Terminal.app profiles. Run through
//   osascript -l JavaScript terminal-app.js write <spec.json> <out.terminal>
//   osascript -l JavaScript terminal-app.js read  <in.terminal>
// Terminal.app stores each colour as an NSKeyedArchiver-archived NSColor, so
// the file can only be produced faithfully through AppKit itself.
// `write` reads {name, colors: {Key: "#rrggbb"}} and writes an XML plist.
// `read` prints {Key: "#rrggbb"} for every colour key, decoded back through
// NSKeyedUnarchiver and converted to sRGB, so build.mjs can compare.

ObjC.import('AppKit')
ObjC.import('Foundation')

function hexToComponents(hex) {
  const n = parseInt(hex.slice(1), 16)
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255]
}

function readText(path) {
  const s = $.NSString.stringWithContentsOfFileEncodingError(path, $.NSUTF8StringEncoding, null)
  if (s.isNil()) throw new Error('cannot read ' + path)
  return ObjC.unwrap(s)
}

function write(specPath, outPath) {
  const spec = JSON.parse(readText(specPath))
  const dict = $.NSMutableDictionary.alloc.init
  for (const key of Object.keys(spec.colors)) {
    const [r, g, b] = hexToComponents(spec.colors[key])
    const color = $.NSColor.colorWithSRGBRedGreenBlueAlpha(r, g, b, 1)
    const err = Ref()
    const data = $.NSKeyedArchiver.archivedDataWithRootObjectRequiringSecureCodingError(color, true, err)
    if (data.isNil()) throw new Error('archive failed for ' + key)
    dict.setObjectForKey(data, key)
  }
  dict.setObjectForKey($(spec.name), 'name')
  dict.setObjectForKey($('Window Settings'), 'type')
  dict.setObjectForKey($.NSNumber.numberWithDouble(2.07), 'ProfileCurrentVersion')
  // 100 = NSPropertyListXMLFormat_v1_0
  const plist = $.NSPropertyListSerialization.dataWithPropertyListFormatOptionsError(dict, 100, 0, null)
  if (plist.isNil()) throw new Error('plist serialisation failed')
  if (!plist.writeToFileAtomically(outPath, true)) throw new Error('cannot write ' + outPath)
  return 'wrote ' + outPath
}

function read(inPath) {
  const dict = $.NSDictionary.dictionaryWithContentsOfFile(inPath)
  if (dict.isNil()) throw new Error('not a plist: ' + inPath)
  const out = {}
  const keys = dict.allKeys
  for (let i = 0; i < keys.count; i++) {
    const key = ObjC.unwrap(keys.objectAtIndex(i))
    const value = dict.objectForKey(key)
    if (!value.isKindOfClass($.NSData)) continue
    const color = $.NSKeyedUnarchiver.unarchivedObjectOfClassFromDataError($.NSColor, value, null)
    if (color.isNil()) throw new Error('cannot decode ' + key)
    const srgb = color.colorUsingColorSpace($.NSColorSpace.sRGBColorSpace)
    const to8 = (v) => Math.round(v * 255).toString(16).padStart(2, '0')
    out[key] = '#' + to8(srgb.redComponent) + to8(srgb.greenComponent) + to8(srgb.blueComponent)
  }
  out.name = ObjC.unwrap(dict.objectForKey('name'))
  out.type = ObjC.unwrap(dict.objectForKey('type'))
  return JSON.stringify(out)
}

function run(argv) {
  if (argv[0] === 'write') return write(argv[1], argv[2])
  if (argv[0] === 'read') return read(argv[1])
  throw new Error('usage: write <spec.json> <out.terminal> | read <in.terminal>')
}
