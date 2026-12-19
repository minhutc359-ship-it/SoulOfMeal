// Run with three transparent RGBA source paths and a destination directory.
// ImageMagick isolates connected ink before cropping. Per-character scale, ground at 90%.
import {execFileSync as exec} from 'node:child_process';
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,basename} from 'node:path';
const [,,hero,beasts,chiefs,out]=process.argv;
const dest='src/tower/art/roads';
const sha=f=>createHash('sha256').update(read(f)).digest('hex');
const im=(...args)=>exec('convert',args,{encoding:'utf8'});
const store=(p,v)=>write(p,JSON.stringify(v,null,2));
const pages={},dir=p=>mkdirSync(p,{recursive:true});
dir(out);dir(dest);
for(const [f,names,title] of [[hero,['chr_bunbo_holinh'],'blade'],[beasts,['squirrel','tea','boar','fox'],'ridge'],[chiefs,['king','stone','frog','rice'],'gate']]){
 const cut=[f,'-alpha','extract','-threshold','42%'];
 const components=im(...cut,'-define','connected-components:verbose=true','-connected-components','8','null:');
 const boxes=[...components.matchAll(/(\d+): (\d+)x(\d+)\+(\d+)\+(\d+) ([\d.]+),([\d.]+) (\S+) srgb\(255/g)]
   .map(m=>m.slice(1).map(Number)).filter(a=>a[7]>15000).sort((a,b)=>Math.floor(a[6]/312)-Math.floor(b[6]/312)||a[5]-b[5]);
 if(boxes.length!==16)throw Error('Inspect alpha: '+boxes.length);
 const page=[],coords={};
 for(const [j,id] of names.entries()){
   const main=names.length===1, key=main?id:'road_'+id;
   const cid=main?id:(['tea','rice','squirrel'].includes(id)?'mob_':'boss_')+key;
   const base=out+'/'+cid;
   dir(base);
   const poses=main?['idle','idle','jump','fall','run','run','run','run','attack_a','attack_a','attack_a','attack_a','skill_01','skill_01','hit','defeat']:['idle','walk','attack_a','defeat'];
   const body=main?boxes:boxes.slice(j*4,j*4+4);
   const ratio=420/Math.max(...body.flatMap(a=>[a[1],a[2]]));
   const animations={},frames={},clips={};
   const manifest={character_id:cid,skin_id:'roads',identity_review:'pending',rights_status:'pending_review',
     source:basename(f),source_sha256:sha(f),frame_size_px:[512,512],anchor_normalized:[.5,.9],animations,hashes:{}};
   for(const [k,[label,w,h,x,y]] of body.entries()){
     const clip=poses[k],fps=clip==='idle'?2:clip==='run'?12:10,loop=['idle','walk','run'].includes(clip);
     const files=(animations[clip]??={fps,loop,directions:{E:{frames:[]}}}).directions.E.frames;
     const p='animations/'+clip+'/E';dir(base+'/'+p);
     const fn=p+'/'+cid+'_roads_'+clip+'_e_f00'+files.length+'.png';
     const target=base+'/'+fn;
     const crop=(w+8)+'x'+(h+8)+'+'+Math.max(0,x-4)+'+'+Math.max(0,y-4);
     im(f,'(',...cut,'-define','connected-components:keep='+label,'-define','connected-components:mean-color=true',
       '-connected-components','8','-morphology','Dilate','Disk:2','-alpha','copy',')','-compose','DstIn','-composite','-compose','Over',
       '-crop',crop,'+repage','-resize',(ratio*100)+'%','-gravity','South','-background','none','-extent','512x512+0-47','-strip','PNG32:'+target);
     files.push(fn);manifest.hashes[fn]=sha(target);
     const pos=page.length;
     page.push(target);
     coords[key+'/'+k]=frames[k]={x:pos%4*260+2,y:Math.floor(pos/4)*260+2,w:256,h:256};
     (clips[clip]??={fps,loop,directions:{E:{frames:[],anchor_normalized:[.5,.9]}}}).directions.E.frames.push(String(k));
   }
   if(main){
     clips.idle.directions.E.frames=['0','0','0','0','0','0','0','0','1','0'];clips.idle.fps=4;
     clips.attack_b=clips.attack_a;clips.ultimate_01=clips.skill_01;clips.walk=clips.run;
   }else{clips.run=clips.walk;clips.skill_01=clips.attack_a;clips.hit=clips.idle;}
   pages[key]={page:title,frames,clips};
   store(base+'/manifest.json',manifest);
   exec('python',['../.agents/skills/soul-of-meal-sprite/scripts/validate_sprite.py','--manifest',base+'/manifest.json','--root',base,'--strict','--report',base+'/checks.json']);
 }
 exec('montage',[...page,'-tile','4x4','-geometry','256x256+2+2','-background','none','PNG32:'+out+'/'+title+'.png']);
 store(out+'/'+title+'.json',coords);
 im(out+'/'+title+'.png','-quality','86',dest+'/'+title+'.webp');
 console.log(title,sha(dest+'/'+title+'.webp'));
}
store(dest+'/registry.json',pages);
