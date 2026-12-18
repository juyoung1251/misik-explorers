import { build } from "esbuild";
import { copyFile, lstat, mkdir, readFile, realpath, rm, writeFile } from "node:fs/promises";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = await realpath(fileURLToPath(new URL("..", import.meta.url)));
const inRoot = (...parts) => join(root,...parts);
const version = JSON.parse(await readFile(inRoot("package.json"),"utf8")).version;
const portraitAsset = "assets/duel-portraits.webp";
const projectAssets = [
  "assets/castle-title.png", "assets/castle-keeper.png",
  "assets/castle-glass.js", "assets/world-3d.js", "assets/lantern-expedition.webp",
  portraitAsset, "assets/portrait-data.js", "assets/fieldbook-font.css", "assets/fieldbook-font-OFL.txt"
];
const runtime = ["style.css","exam-data.js","practice-data.js","field-data.js","castle.js","scene.js","learning.js","battle.js","interface.js","game.js"];

function shortHash(value) {
  let state=2166136261;
  for (const byte of value) state=Math.imul(state^byte,16777619);
  return (state>>>0).toString(16).padStart(8,"0");
}

async function clearOutput(dir) {
  const parent = resolve(root,"dist");
  if (dirname(dir)!==parent || relative(parent,dir).includes("..")) throw Error("빌드 경로 범위 오류");
  await mkdir(parent,{recursive:true});
  if (relative(parent,await realpath(parent))!=="") throw Error("빌드 폴더가 별칭을 사용하고 있어요.");
  const info=await lstat(dir).catch(e=>{ if(e.code!=="ENOENT")throw e; return null; });
  if (info) {
    if (!info.isDirectory() || info.isSymbolicLink() || relative(dir,await realpath(dir))!=="") throw Error("빌드 대상이 일반 폴더가 아니에요.");
    await rm(dir,{recursive:true,force:true});
  }
  await mkdir(join(dir,"assets"),{recursive:true});
}

await build({
  entryPoints:[inRoot("src","world.mjs")],
  outfile:inRoot("assets","world-3d.js"),
  loader:{".webp":"dataurl"},
  bundle:true, format:"iife", globalName:"BistroWorld3D", target:["chrome112","edge112","firefox115"],
  minify:true,legalComments:"eof"
});
const texture=await readFile(inRoot("assets","castle-glass.png"));
await writeFile(inRoot("assets","castle-glass.js"),"const CASTLE_GLASS_DATA = "+JSON.stringify("data:image/png;base64,"+texture.toString("base64"))+";\n");
const fieldbookFont=await readFile(inRoot("assets","fieldbook-gowun.woff2"));
await writeFile(inRoot("assets","fieldbook-font.css"),`@font-face{font-family:"Gowun Fieldbook";font-style:normal;font-weight:700;font-display:swap;src:url("data:font/woff2;base64,${fieldbookFont.toString("base64")}") format("woff2")}`);

const entry=await readFile(inRoot("시작하기.html"),"utf8");
const portrait=await readFile(inRoot(portraitAsset));
for (const kind of ["offline","web"]) {
  const dir=inRoot("dist",kind);
  await clearOutput(dir);
  let html=entry;
  html=html.replace('<meta name="theme-color"', '<meta name="game-version" content="'+version+'">\n  <meta name="theme-color"');
  const web=kind==="web";
  const portraitReference=web?portraitAsset.replace(".webp","."+shortHash(portrait)+".webp"):portraitAsset;
  for (const source of [...runtime,...projectAssets]) {
    let content=source===portraitAsset?portrait:await readFile(inRoot(source));
    if(web&&source==="style.css")content=Buffer.from(content.toString("utf8").replaceAll(portraitAsset,portraitReference));
    if(content.byteLength>25*1024*1024)throw Error("배포 파일 크기 초과 "+source);
    const ext=/\.(js|css)$/.exec(source);
    // Change the URL when the content changes, even for caches that ignore query parameters.
    const reference=source===portraitAsset?portraitReference:web&&ext?source.slice(0,-ext[0].length)+"."+shortHash(content)+ext[0]:source;
    if (ext) html=html.replaceAll('"'+source+'"','"'+reference+'"');
    await writeFile(join(dir,reference),content);
  }
  await writeFile(join(dir,kind==="web"?"index.html":"시작하기.html"),html);
  for(const file of ["LICENSE","ASSETS-LICENSE.md"]) await copyFile(inRoot(file),join(dir,file));
  await copyFile(inRoot("node_modules","three","LICENSE"),join(dir,"THREE-LICENSE.txt"));
  if(kind==="web") {
    await writeFile(join(dir,"_headers"),"/*\n  X-Content-Type-Options: nosniff\n  Referrer-Policy: strict-origin-when-cross-origin\n  Permissions-Policy: interest-cohort=(), camera=(), microphone=(), geolocation=()\n\n/\n  Cache-Control: no-cache\n");
    await writeFile(join(dir,"404.html"),'<!doctype html><html lang="ko"><meta charset="utf-8"><title>길을 잃었어요</title><h1>페이지를 찾을 수 없어요</h1><a href="/">미식 생물 탐험대 시작</a>');
  }
}
console.log("Built web and offline packages for "+version);
