// The sample shop printed on each bag colour: on the home page, in the shop, on the product page and in the catalogue.
// The pictures bag-*, book-*, colour-* and line-*.webp are made with this list. Change a name here; "\u00a0" keeps two words on one line.
import {fontsReady} from "./bag-models.js?v=26";
import {FONTS} from "./design-parts.js?v=11";

const JS="जय\u00a0शंकर ",EN="Jay\u00a0Shankar ";
// name, small line, layout, print colour, second colour, letters
const SHOPS={
 Red:[JS+"हॉटेल","चहा, नाश्ता आणि जेवण","border","#fff6e4","#ffd257","Sign"],
 White:[JS+"मेडिकल","औषधे आणि आरोग्य","border","#14603a","#c2410c","Sign"],
 Green:[JS+"कृषी\u00a0सेवा\u00a0केंद्र","बियाणे, खते आणि औषधे","band","#fffaf0","#ffd257","Sign"],
 Blue:[EN+"Mobile\u00a0Shop","Mobiles & covers","classic","#ffffff","#ffd257","Impact"],
 Black:[EN+"Men's\u00a0Wear","Shirts & suits","badge","#e9e6df","#d9ad4f","Georgia"],
 Maroon:[JS+"कापड\u00a0दुकान","साड्या आणि ड्रेस","flowers","#fff6e4","#f0c05a","Sign"],
 Brown:[EN+"Footwear","Shoes & sandals","classic","#fff6e4","#ffd88a","Verdana"],
 Yellow:[JS+"किराणा","सर्व किराणा माल","pattern","#8a1216","#14603a","Sign"],
 Orange:[JS+"स्वीट्स","ताजी मिठाई","band","#fff6e4","#ffe08a","Sign"],
 Purple:[EN+"Cosmetics","Beauty & care","flowers","#ffffff","#f7b9d4","Georgia"],
 Pink:[EN+"Boutique","Ladies wear","border","#ffffff","#ffd9a0","Georgia"],
 "Milky White":[JS+"ज्वेलर्स","सोने आणि चांदी","border","#7a1236","#b07d1e","Sign"]
};
// a second shop, where the same colour hangs on the rail twice
const MORE={"d-cut Blue":[JS+"बुक\u00a0डेपो","वह्या आणि पुस्तके","border","#ffffff","#ffd257","Sign"]};

// what makeBag() prints on a bag of this type and colour; an unknown colour keeps our own print
export function shopPrint(type,colour){
 const s=MORE[type+" "+colour]||SHOPS[colour];if(!s)return {shop:true};
 const [name,line,layout,ink,accent,font]=s;return {design:{name,line,layout,ink,accent,font:FONTS[font],scale:1}};
}
const wait=Promise.all([...Object.values(SHOPS),...Object.values(MORE)].flatMap(([name,line,,,,font])=>
 [["700 40px "+FONTS[font],name],["40px "+FONTS[font],name],["700 40px "+FONTS.Arial,line]].map(f=>document.fonts.load(...f)))).catch(()=>{});
export const namesReady=fontsReady.then(()=>Promise.race([wait,new Promise(r=>setTimeout(r,2500))]));
