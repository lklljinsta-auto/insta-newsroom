const path=require('node:path');
require('esbuild').buildSync({entryPoints:[path.join(__dirname,'ui/main.tsx')],bundle:true,minify:true,jsx:'automatic',outfile:path.join(__dirname,'docs/desk.js'),nodePaths:require.resolve.paths('react'),define:{'process.env.NODE_ENV':'"production"'}});
