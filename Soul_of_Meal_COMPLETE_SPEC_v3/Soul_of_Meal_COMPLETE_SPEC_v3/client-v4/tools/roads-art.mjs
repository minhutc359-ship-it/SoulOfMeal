// Run with three transparent RGBA source paths and a destination directory.
// ImageMagick isolates connected ink before cropping. Per-character scale, ground at 90%.
import {execFileSync as exec} from 'node:child_process';
import {readFileSync as read,writeFileSync as write,mkdirSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {resolve,basename} from 'node:path';
// --village OUT leaf.png pho.png bao.png coffee.png buildings.png
const [,,hero,beasts,chiefs,output]=process.argv;
const village=hero==='--village',out=village?beasts:output;
const dest='src/tower/art/'+(village?'village':'roads');
const sha=f=>createHash('sha256').update(read(f)).digest('hex');
const im=(...args)=>exec('convert',args,{encoding:'utf8'});
const store=(p,v)=>write(p,JSON.stringify(v,null,2));
const pages={},dir=p=>mkdirSync(p,{recursive:true});
dir(out);dir(dest);
const guests=['goicuon_diepnhi','pho_lamvu','banhbao_bachngoc','caphe_davu'];
const batch=village?guests.map((name,i)=>[process.argv[i+4],['chr_'+name],name.split('_')[0]]):[[hero,['chr_bunbo_holinh'],'blade'],[beasts,['squirrel','tea','boar','fox'],'ridge'],[chiefs,['king','stone','frog','rice'],'gate']];
if(village){
 const sheet=process.argv[8];
 if(im(sheet,'-format','%wx%h','info:')!=='1536x1024')throw Error('Inspect village sheet');
 ['stove','garden','fishing','restaurant','armory','shrine'].forEach((name,i)=>{
   im(sheet,'-crop','512x512+'+(i%3*512)+'+'+(Math.floor(i/3)*512),'+repage','-trim','+repage','-resize','352x352','-quality','88',dest+'/'+name+'.webp');
 });
}
for(const [f,names,title] of batch){
 const cut=[f,'-alpha','extract','-threshold','42%'];
 const components=im(...cut,'-define','connected-components:verbose=true','-connected-components','8','null:');
 const boxes=[...components.matchAll(/(\d+): (\d+)x(\d+)\+(\d+)\+(\d+) ([\d.]+),([\d.]+) (\S+) srgb\(255/g)]
   .map(m=>m.slice(1).map(Number)).filter(a=>a[7]>15000).sort((a,b)=>Math.floor(a[6]/312)-Math.floor(b[6]/312)||a[5]-b[5]);
 if(boxes.length!==16)throw Error('Inspect alpha: '+title+' '+boxes.length);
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
   const manifest={character_id:cid,skin_id:village?'village':'roads',identity_review:'pending',rights_status:'pending_review',
     source:basename(f),source_sha256:sha(f),frame_size_px:[512,512],anchor_normalized:[.5,.9],animations,hashes:{}};
   for(const [k,[label,w,h,x,y]] of body.entries()){
     const clip=poses[k],fps=clip==='idle'?2:clip==='run'?12:10,loop=['idle','walk','run'].includes(clip);
     const files=(animations[clip]??={fps,loop,directions:{E:{frames:[]}}}).directions.E.frames;
     const p='animations/'+clip+'/E';dir(base+'/'+p);
     const fn=p+'/'+cid+'_'+manifest.skin_id+'_'+clip+'_e_f00'+files.length+'.png';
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
   if(village){
     manifest.sockets={hand:[0.65,0.58],ground:[.5,.9]};
     manifest.hitbox_world={width:18,height:36};
     manifest.events={attack_a:{contactPose:2},skill_01:{releasePose:1}};
   }
   store(base+'/manifest.json',manifest);
   exec('python',['../.agents/skills/soul-of-meal-sprite/scripts/validate_sprite.py','--manifest',base+'/manifest.json','--root',base,'--strict','--report',base+'/checks.json']);
 }
 exec('montage',[...page,'-tile','4x4','-geometry','256x256+2+2','-background','none','PNG32:'+out+'/'+title+'.png']);
 store(out+'/'+title+'.json',coords);
 im(out+'/'+title+'.png','-quality','86',dest+'/'+title+'.webp');
 console.log(title,sha(dest+'/'+title+'.webp'));
}
store(dest+'/registry.json',pages);
