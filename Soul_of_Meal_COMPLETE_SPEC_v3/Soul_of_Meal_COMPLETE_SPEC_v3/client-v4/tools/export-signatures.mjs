// From client-v4, node tools/export-signatures.mjs /path/to/art-pack
// The five original transparent release sheets belong in <pack>/source.
import {execFileSync} from 'node:child_process';
import {mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {createHash} from 'node:crypto';
const pack=resolve(process.argv[2]);
const output='src/tower/art/signature';
const scripts='../.agents/skills/soul-of-meal-sprite/scripts';
const digest=p=>createHash('sha256').update(readFileSync(p)).digest('hex');
const convert=(...args)=>execFileSync('convert',args);
const write=(p,value)=>writeFileSync(p,JSON.stringify(value,null,2)+'\n');
const registry={};
// Fixed grid in each sheet. Feet in each row register to 461/512.
// Slight corrections account for ground contact vs a low weapon tip.
const poses={
  chr_bunbo_holinh:[420,420,420,416,418,417],
  chr_goicuon_diepnhi:[442,442,442,430,428,442],
  chr_pho_lamvu:[442,440,440,437,436,436],
  chr_banhbao_bachngoc:[422,423,424,412,413,414],
  chr_caphe_davu:[433,433,434,416,418,416],
};
for(const [id,soles] of Object.entries(poses)){
  const root=pack+'/assets/characters/'+id+'/signature',source=pack+'/source/'+id+'.png';
  const dir='animations/ultimate_01/E';
  mkdirSync(root+'/'+dir,{recursive:true});
  const prefix=id+'_signature',files=[];
  for(let i=0;i<6;i++){
    const file=dir+'/'+prefix+'_ultimate_01_e_f00'+i+'.png';
    const x=i%3*512+(id==='chr_bunbo_holinh'&&i===3?24:0);
    const y=Math.floor(i/3)*512;
    convert('-size','512x512','xc:none','(',source,'-crop','512x512+'+x+'+'+y,'+repage',')',
      '-geometry','+0+'+(461-soles[i]),'-composite','-strip','PNG32:'+root+'/'+file);
    files.push(file);
  }
  const manifest={schema_version:'1.0',character_id:id,skin_id:'signature',identity_review:'pending_review',rights_status:'pending_review',
    frame_size_px:[512,512],anchor_normalized:[.5,.9],source_sha256:digest(source),
    animations:{ultimate_01:{fps:12,loop:false,hitbox_world:[-9,-36,18,36],sockets:{hand:[.68,.58],foot:[.5,.9]},
      events:[{frame:0,type:'charge'},{frame:3,type:'release'},{frame:5,type:'recover'}],directions:{E:{frames:files}}}}};
  const file=root+'/'+prefix+'.sprite.json';
  write(file,manifest);
  copyFileSync('../examples/characters/'+id+'/identity.json',root+'/identity.json');
  const key=root+'/atlases/'+prefix;
  execFileSync('python',[scripts+'/build_atlas.py','--frames-dir',root+'/'+dir,'--output-prefix',key,'--fps','12']);
  const report=root+'/qa/validation_report.json';
  execFileSync('python',[scripts+'/validate_sprite.py','--manifest',file,'--root',root,'--strict','--report',report],{stdio:'inherit'});
  const sheet=key+'_a00.png';
  convert(sheet,'-resize','50%','-quality','92',output+'/'+id+'.webp');
  const frames=Object.values(JSON.parse(readFileSync(key+'_a00.json')).frames)
    .map(({frame:f})=>[f.x/2,f.y/2,f.w/2,f.h/2]);
  registry[id]={frames,anchor:[.5,.9]};
  write(root+'/qa/checksums.json',Object.fromEntries([...files.map(f=>root+'/'+f),sheet,key+'_a00.json',file].map(p=>[p.slice(root.length+1),digest(p)])));
}
write(output+'/frames.json',registry);
