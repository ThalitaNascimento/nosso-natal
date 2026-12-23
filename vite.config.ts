import {defineConfig} from 'vite'

const version = process.env.GITHUB_RUN_NUMBER || '0'
export default defineConfig({
  plugins: [{
    name: 'game-version',
    transformIndexHtml() {
      return [{tag:'meta',attrs:{name:'game-version',content:version},injectTo:'head'}]
    }
  }]
})
