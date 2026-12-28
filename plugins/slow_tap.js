const fs = require('fs');
const file = require('path').join(__dirname, '../node_modules/expo-router/build/link/LinkWithPreview.js');
let s = fs.readFileSync(file, 'utf8');
if (!s.includes('onTapLost')) {
  for (const [a, b] of [
    ['    const isPreviewTapped = ', '    const menuShown = (0, _react().useRef)(false);\n    const isPreviewTapped = '],
    ['        onWillPreviewOpen: ()=>{\n', '        onDidPreviewOpen: ()=>{\n            menuShown.current = true;\n        },\n        onWillPreviewOpen: ()=>{\n            menuShown.current = false;\n'],
    ['        onPreviewWillClose: ()=>{\n', '        onPreviewWillClose: ()=>{\n            if (!menuShown.current) rest.onTapLost?.(rest.href);\n'],
  ]) {
    if (s.split(a).length !== 2) throw new Error('slow_tap: expo-router تغيرت، راجع LinkWithPreview');
    s = s.replace(a, () => b);
  }
  fs.writeFileSync(file, s);
}
