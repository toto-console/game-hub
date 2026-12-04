import {defineConfig} from 'vitest/config';
export default defineConfig({resolve:{preserveSymlinks:true,alias:{'@decky/api':new URL('./preview/decky-stub.tsx',import.meta.url).pathname.replace(/^\/([A-Z]:)/,'$1')}},test:{pool:'threads',maxWorkers:1,environment:'jsdom',include:['tests/**/*.test.ts','tests/**/*.test.tsx'],clearMocks:true}});
