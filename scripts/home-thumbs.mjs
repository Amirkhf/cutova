#!/usr/bin/env node
/**
 * Les 14 vignettes du carrousel de l'accueil (public/app/img/{slug}.webp, et img/en/ si elles contiennent du texte).
 * `node scripts/home-thumbs.mjs [slug…]`. Photos Pexels du dépôt ; CV, lettre, graphique, image compressée et image agrandie
 * sortent de nos outils (scripts/home-thumbs/). Dans une scène, t : 0 = français, 1 = anglais.
 */
import { rm, writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import sharp from "sharp";
import { EN_IMG, S as HOME } from "../src/front/views.js";

const at=(path)=>new URL(path,import.meta.url).href;
const I=at('../tests/images/'),A=at('../public/app/samples/'),W=at('./home-thumbs/'),F=at('../public/app/fonts/'),L=(t)=>t?'en':'fr';
const im=(s,x,y,w,h,pos='50% 50%',css='')=>`<div class=a style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;background:url(${s}) ${pos}/cover;${css}"></div>`;
const bx=(x,y,w,h,css,inner='')=>`<div class=a style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;${css}">${inner}</div>`;
const tx=(s,x,y,size,css='')=>`<div class=a style="left:${x}px;top:${y}px;font-size:${size}px;line-height:1.05;white-space:pre;${css}">${s}</div>`;
const SH='box-shadow:0 1px 2px #1311131f,0 14px 34px #13111333;';
const paper=(s,x,y,w,css='')=>`<img class=a src="${W+s}" style="left:${x}px;top:${y}px;width:${w}px;${SH}${css}">`;
const IV='#f6f4ec',ST='#dcd9ce',SG='#8f9b7e',CR='#e7eacb';
const pf='font-family:Playfair;',lab='font-weight:700;letter-spacing:-.01em;';

const SCENES={
  'remove-background': (t) => bx(0,0,546,360,`background:#d3d9b4`)+`<div class=a style="inset:0;clip-path:inset(0 273px 0 0);background:#e9e8ec">${im(A+'person.webp',0,-46,546,546)}</div><div class=a style="inset:0;clip-path:inset(0 0 0 273px)"><img class=a id=cut src="${A}person-cut.webp"></div>`+bx(272,0,2,360,'background:#fff'),
  'resume-builder': (t) => bx(0,0,546,360,`background:${ST}`)+paper(`resume-${L(t)}.webp`,103,34,340),
  'youtube-thumbnail-maker': (t) => im(I+'product-1591.jpg',0,0,546,360,'50% 60%')+bx(0,0,546,360,'background:linear-gradient(90deg,#140b08e6,#140b0899 42%,#140b0800 75%)')+tx(t?'£50.\nReally?':'50 euros.\nVraiment ?',32,98,62,'font-weight:900;color:#fff;letter-spacing:-.045em;line-height:.98')+tx(t?'Headphones, honest review':'Le test du casque, sans filtre',35,240,20,'color:#f3e4dc')+bx(470,316,56,26,'background:#000c;border-radius:5px;color:#fff;font-weight:700;font-size:15px;line-height:26px;text-align:center','12:48'),
  'sign-pdf': (t) => bx(0,0,546,360,`background:${CR}`)+bx(56,0,434,316,`overflow:hidden;background:#fff;${SH}`,`<img src="${W}letter-${L(t)}.webp" style="position:absolute;width:434px;left:0;top:-236px">`)+`<svg class=a style="left:276px;top:206px" width="190" height="86" viewBox="0 0 190 86" fill="none" stroke="#1b2a5e" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M44 17C35 9 17 20 13 41 9 62 25 68 41 53M41 53C46 45 54 42 53 49 52 56 43 57 45 49 47 43 55 44 56 47 55 53 57 56 61 50 64 45 67 43 67 48L66 55C69 46 74 42 76 47L75 55C79 45 85 42 86 48 86 55 90 55 94 48L103 20C97 40 96 56 101 54 106 52 109 45 110 45 109 53 111 56 116 50 121 45 123 43 129 47 M8 70C52 60 112 58 178 63"/></svg>`+bx(264,200,196,98,`border:1.5px solid ${SG};box-sizing:border-box`)+[[264,200],[460,200],[264,298],[460,298]].map(([x,y])=>bx(x-4.5,y-4.5,9,9,`background:#fff;border:1.5px solid ${SG};box-sizing:border-box;border-radius:50%`)).join(''),
  'video-editor': (t) => bx(0,0,546,360,`background:#191c1b`)+im(A+'bg-sea.webp',0,0,546,262,'50% 80%')+tx(t?'Out at sea':'Au large',40,86,58,pf+'color:#26303b;letter-spacing:-.02em')+
 im(A+'bg-sea.webp',18,284,160,50,'70% 90%','border-radius:4px;background-size:80px 50px')+im(A+'bg-field.webp',182,284,190,50,'50% 50%','border-radius:4px;background-size:76px 50px')+im(A+'bg-city.webp',376,284,170,50,'50% 50%','border-radius:4px 0 0 4px;background-size:76px 50px')+bx(128,272,2,74,'background:#fff')+bx(123,268,12,12,'background:#fff;border-radius:50%'),
  'poster-maker': (t) => bx(0,0,546,360,`background:#cfcbbf`)+
 bx(48,30,214,302,`background:${IV};${SH}`,im(I+'glass-5568.jpg',14,14,186,190,'50% 12%')+tx(t?'Flower\nmarket':'Marché\naux fleurs',14,215,31,pf+'color:#26311f;letter-spacing:-.02em;line-height:.98')+tx(t?'Sunday 7 June, 8 am':'Dimanche 7 juin, 8 h',15,283,10.5,'color:#4a5440'))+
 bx(284,30,214,302,`overflow:hidden;background:#15151c;${SH}`,im(I+'glass-1484.jpg',0,0,214,302,'54% 50%')+bx(0,0,214,302,'background:linear-gradient(#0d0d1599,#0d0d1500 45%,#0d0d15aa)')+tx(t?'Autumn\nwines':'Vins\nd’automne',16,16,37,pf+'color:#f7f1e6;letter-spacing:-.02em;line-height:.98')+tx(t?'Tasting, Thursday 8 pm':'Dégustation, jeudi 20 h',17,276,11.5,'color:#f7f1e6')),
  'compress-image': (t) => im(I+'glass-3584.jpg',0,0,546,360,'70% 50%')+im(W+'compress-after.jpg',0,0,546,360,'70% 50%','clip-path:inset(0 0 0 273px);')+bx(272,0,2,360,'background:#fff')+bx(0,240,546,120,'background:linear-gradient(#0000,#0b1405b3)')+tx(t?'143 KB':'143 Ko',22,312,27,lab+'color:#fff')+tx(t?'49 KB':'49 Ko',294,312,27,lab+'color:#fff'),
  'story-maker': (t) => bx(0,0,546,360,`background:#c9cfb0`)+
 [[33,`${im(I+'product-5670.jpg',0,0,148,300,'50% 30%')}${bx(0,190,148,110,'background:linear-gradient(#0000,#1a0f0bd9)')}${tx(t?'The satchel\nis back':'La besace\nest de retour',12,240,19,pf+'color:#fff')}`],
  [199,`${bx(0,0,148,300,'background:#f1efe6')}${im(I+'product-6346.jpg',0,120,148,180,'62% 50%')}${tx(t?'New\nseason':'Nouvelle\nsaison',12,20,28,'font-weight:900;letter-spacing:-.05em;line-height:.95;color:#131113')}${tx(t?'In store Saturday':'En boutique samedi',13,85,11.5,'color:#565e50')}`],
  [365,`${`<div class=a style="inset:0;background:url(${I}logo-109998.jpg) -166px 53px/370px auto no-repeat #020833"></div>`+bx(0,52,148,90,'background:linear-gradient(#020833,#02083300)')}${tx(t?'Open late\ntonight':'Ouvert tard\nce soir',12,22,21,'font-weight:700;letter-spacing:-.03em;color:#fff')}`]].map(([x,h])=>bx(x,30,148,300,'overflow:hidden;border-radius:12px;',h)).join(''),
  'add-subtitles': (t) => im(I+'fur-17773.jpg',0,0,546,360,'50% 40%')+bx(0,200,546,160,'background:linear-gradient(#0000,#000a)')+bx(0,292,546,40,'text-align:center;color:#fff;font-size:27px;font-weight:700;letter-spacing:-.015em;text-shadow:0 1px 4px #0009',t?'So, when is dinner?':'Alors, on mange quand ?'),
  'upscale-image': (t) => im(W+'upscale-after.jpg',0,0,546,360)+`<div class=a style="inset:0;clip-path:inset(0 273px 0 0)"><img class=a src="${W}upscale-before.jpg" style="left:0;top:0;width:546px;height:360px"></div>`+bx(272,0,2,360,'background:#fff')+bx(273,240,273,120,'background:linear-gradient(#0000,#0009)')+tx('×4',490,312,27,lab+'color:#fff'),
  'business-card-maker': (t) => bx(0,0,546,360,`background:#b9b5a7`)+bx(38,38,300,180,`background:#26352b;${SH}`,tx('Lison',24,24,44,pf+'color:#f3ecd9;letter-spacing:-.02em')+tx(t?'Seasonal flowers':'Fleurs de saison',26,140,14,'color:#c9d0b8'))+bx(208,142,300,180,`background:#fbf9f2;${SH}`,tx('Lison Aubry',24,26,21,pf+'color:#26352b')+tx(t?'Florist':'Fleuriste',24,55,13,'color:#6a7560')+tx(t?'8 Lilac Street, Leeds\n07700 900123\nlison@example.com':'8 rue des Lilas, Lyon\n06 00 00 00 00\nlison@exemple.fr',24,102,13,'color:#26352b;line-height:1.42')),
  'jpg-to-pdf': (t) => bx(0,0,546,360,`background:${SG}`)+[[36,I+'signature-51159.jpg','30% 50%'],[199,I+'signature-175045.jpg','22% 50%'],[362,A+'bg-field.webp','85% 50%']].map(([x,f,p])=>bx(x,44,148,209,`background:#fff;${SH}`,im(f,10,10,128,189,p))).join('')+bx(0,284,546,34,'text-align:center;color:#131113;font-weight:700;font-size:25px;letter-spacing:-.02em','3 photos, 1 PDF'),
  'convert-image': (t) => [['JPG','0%'],['PNG','50%'],['WebP','100%']].map(([n],i)=>`<div class=a style="left:${i*182}px;top:0;width:182px;height:360px;overflow:hidden">${im(A+'bg-dusk.webp',-i*182,0,546,360,'50% 100%')}${tx(n,20,312,25,lab+'color:#fff')}</div>`).join('')+[182,364].map(x=>bx(x-1,0,2,360,'background:#ffffffd9')).join(''),
  'chart-maker': (t) => bx(0,0,546,360,'background:#fefefb')+`<img class=a src="${W}chart-${L(t)}.webp" style="left:-6px;top:6px;width:558px">`,
};

if (HOME.some(([slug]) => !SCENES[slug])) throw new Error("Une vignette du carrousel n'a pas de scène");
const css=[['Schibsted',400,'Schibsted-400'],['Schibsted',700,'Schibsted-700'],['Schibsted',900,'Schibsted-900'],['Playfair',400,'Playfair-700']].map(([n,w,f])=>`@font-face{font-family:${n};font-weight:${w};src:url(${F+f}.ttf)}`).join('')
  +'body{margin:0;width:546px;height:360px;overflow:hidden;position:relative;font-family:Schibsted}.a{position:absolute}#cut{left:60.8px;top:-41.3px;width:460.6px}';
const only=process.argv.slice(2),file=new URL('./home-thumbs/page.html',import.meta.url);
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_PATH||undefined});
const page=await browser.newPage({viewport:{width:546,height:360},deviceScaleFactor:2});
for(const slug of Object.keys(SCENES).filter((s)=>!only.length||only.includes(s)))for(const t of EN_IMG.includes(slug)?[0,1]:[0]){
  await writeFile(file,`<!doctype html><meta charset=utf-8><style>${css}</style>${SCENES[slug](t)}`);
  await page.goto(file.href);
  await page.evaluate(()=>document.fonts.ready);
  await sharp(await page.screenshot()).webp({quality:80}).toFile(new URL(`../public/app/img/${t?'en/':''}${slug}.webp`,import.meta.url).pathname);
}
await rm(file);
await browser.close();
