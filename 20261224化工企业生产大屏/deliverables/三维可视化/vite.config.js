import {defineConfig} from 'vite'
import {viteSingleFile} from 'vite-plugin-singlefile'
import {fileURLToPath} from 'node:url'
export default defineConfig({
  base:'./',
  assetsInclude:['**/*.glb'],
  server:{fs:{allow:[fileURLToPath(new URL('../../',import.meta.url))]}},
  plugins:[viteSingleFile()],
  build:{outDir:'dashboard/chem-3d-plant',assetsInlineLimit:80000000,
    target:'es2022',modulePreload:false,reportCompressedSize:false}
})
