import { readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { unzipSync, zipSync } from "three/addons/libs/fflate.module.js";

const root=fileURLToPath(new URL("..",import.meta.url));
const files=join(root,"dist","offline");
const zip=join(root,"미식 생물 탐험대 - 한식 3D.zip");
const entries={};
const resources=await readdir(join(files,"assets"),{withFileTypes:true});
const game=await readdir(files,{withFileTypes:true});
for(const name of [...game.filter(x=>x.isFile()).map(x=>x.name),...resources.filter(x=>x.isFile()).map(x=>"assets/"+x.name)].sort()) {
  entries[name]=await readFile(join(files,name));
}
if(!entries["시작하기.html"]) throw Error("시작하기.html을 빌드해 주세요.");
const archive=zipSync(entries,{level:6});
const checked=unzipSync(archive);
for(const [name,data] of Object.entries(entries)) {
  if(!checked[name] || !Buffer.from(checked[name]).equals(data)) throw Error("ZIP 검증 실패 "+name);
}
await writeFile(zip,archive);
console.log(zip);
