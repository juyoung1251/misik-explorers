import { build } from "esbuild";
import { mkdir,readFile,writeFile } from "node:fs/promises";
import { dirname,join } from "node:path";
import { fileURLToPath } from "node:url";

const root=fileURLToPath(new URL("..",import.meta.url));
const output=join(root,"dist","portrait-studio","index.html");
const fields=await readFile(join(root,"field-data.js"),"utf8");
const bundle=await build({
  entryPoints:[join(root,"tools","portrait-studio.mjs")],write:false,bundle:true,format:"esm",
  loader:{".webp":"dataurl"},target:["chrome112","edge112","firefox115"],legalComments:"none",minify:true
});
await mkdir(dirname(output),{recursive:true});
await writeFile(output,`<!doctype html>
<html lang="ko"><meta charset="utf-8"><title>생물 초상화 스튜디오</title>
<style>body{font-family:system-ui;background:#182630;color:#fff3d7;padding:16px}button{margin-inline-end:8px;padding:8px}canvas{display:block;max-width:100%;height:auto;margin-block:16px}</style>
<button id="save-atlas" disabled>이미지 저장</button><button id="save-index" disabled>초상화 목록 저장</button>
<p id="studio-status">초상화를 그리는 중이에요.</p><canvas id="portrait-atlas"></canvas>
<script>const STUDY_QUESTIONS=[];${fields.replaceAll("</script","<\\/script")}</script>
<script type="module">${bundle.outputFiles[0].text.replaceAll("</script","<\\/script")}</script>`);
console.log(output);
