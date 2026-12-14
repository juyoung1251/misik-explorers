import { readdir, readFile, writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { join } from "node:path";
import { unzipSync, zipSync } from "three/addons/libs/fflate.module.js";

const root=fileURLToPath(new URL("..",import.meta.url));
const { version }=JSON.parse(await readFile(join(root,"package.json"),"utf8"));
const packages=[
  ["offline","시작하기.html",`미식 생물 탐험대 - 한식 3D v${version}.zip`],
  ["web","index.html",`Cloudflare-전용-미식-생물-탐험대-v${version}.zip`]
];

for(const [kind,entry,filename] of packages) {
  const files=join(root,"dist",kind);
  const entries={};
  const resources=await readdir(join(files,"assets"),{withFileTypes:true});
  const game=await readdir(files,{withFileTypes:true});
  for(const name of [...game.filter(x=>x.isFile()).map(x=>x.name),...resources.filter(x=>x.isFile()).map(x=>"assets/"+x.name)].sort()) {
    entries[name]=await readFile(join(files,name));
  }
  if(!entries[entry]) throw Error(entry+"을 빌드해 주세요.");
  const archive=zipSync(entries,{level:6});
  const checked=unzipSync(archive);
  for(const [name,data] of Object.entries(entries)) {
    if(!checked[name] || !Buffer.from(checked[name]).equals(data)) throw Error("ZIP 검증 실패 "+name);
  }
  const destination=join(root,filename);
  await writeFile(destination,archive);
  console.log(destination);
}
