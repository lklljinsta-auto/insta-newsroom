const path = require('node:path');
const fs = require('node:fs');
const {createHash} = require('node:crypto');
const docs = path.join(__dirname, 'docs');
require('esbuild').buildSync({
  entryPoints: [path.join(__dirname, 'ui/main.tsx')],
  bundle: true, minify: true, jsx: 'automatic', outfile: path.join(docs, 'desk.js'),
  nodePaths: require.resolve.paths('react'), define: {'process.env.NODE_ENV':'"production"'},
});
function version(file) {
  return createHash('sha256').update(fs.readFileSync(path.join(docs, file))).digest('hex').slice(0,16);
}
const entry = path.join(docs, 'index.html');
const html = fs.readFileSync(entry, 'utf8').replace(
  /\.\/(desk\.js|desk\.css|newsroom\.css)(?:\?v=[a-f0-9]+)?/g,
  (_,file)=>'./'+file+'?v='+version(file)
);
fs.writeFileSync(entry, html);
