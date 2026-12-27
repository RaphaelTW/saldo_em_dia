import {defineConfig,devices} from "@playwright/test";
export default defineConfig({
 testDir:"./e2e",timeout:30000,fullyParallel:false,retries:process.env.CI?1:0,workers:2,
 reporter:[["list"],["html",{open:"never"}]],
 use:{baseURL:"http://127.0.0.1:4173",trace:"retain-on-failure",screenshot:"only-on-failure"},
 projects:[{name:"desktop",use:{...devices["Desktop Chrome"]}},{name:"mobile",use:{...devices["Pixel 7"]}}],
 webServer:{command:"npm run preview -- --port 4173 --strictPort",url:"http://127.0.0.1:4173",reuseExistingServer:!process.env.CI,timeout:30000}
});
