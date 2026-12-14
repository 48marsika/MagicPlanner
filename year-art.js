/* Magic Planner build: 60 */
(function (root) {
  'use strict';
  // All coordinates and paint values belong to the preset, never to a user field.
  const paper='#fff8e6',gold='#ffd77e',snow='#fffdf3';
  const path=(fill,d)=>`<path fill="${fill}" d="${d}"/>`;
  const line=(stroke,width,d)=>`<path fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round" d="${d}"/>`;
  const disc=(cx,cy,r,fill)=>`<circle cx="${cx}" cy="${cy}" r="${r}" fill="${fill}"/>`;
  const oval=(cx,cy,rx,ry,fill)=>`<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}"/>`;
  const rect=(x,y,w,h,r,fill)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
  const at=(x,y,s,art)=>`<g transform="translate(${x} ${y}) scale(${s})">${art}</g>`;
  const star=(x,y,r,color=snow)=>at(x,y,r/10,path(color,'M0-10Q1-1 9 0Q1 1 0 10Q-1 1-9 0Q-1-1 0-10'));
  const cloud=(x,y,s)=>at(x,y,s,path(snow,'M0 0a14 14 0 0 1 17-11a19 19 0 0 1 37 2a11 11 0 0 1 17 9Z'));
  const pine=(x,y,s,c)=>at(x,y,s,line(c,4,'M0 0v-24')+path(c,'M-17-10l11-22h-6L0-69l12 37H6l11 22Z'));
  const hill=(c,d)=>path(c,d+'V302H-2Z');
  const lawn=(c1,c2)=>hill(c1,'M-2 205Q76 169 143 205T302 182')+hill(c2,'M-2 234Q136 190 302 240');
  function coins(x,y,n){
    let stack='';
    for(let i=0;i<n;i++)stack+=at(x+(i%2)*2,y-i*12,1,
      path('#cb7f32','M-30-13h60V0C30 10-30 10-30 0Z')+
      path('#edaa42','M-23-8h32V6q-18 2-32-1Z')+line(gold,3,'M-15-6v8')+
      oval(0,-12,30,7,gold)+oval(0,-12,21,4,'#e6a246'));
    return stack;
  }
  function finance(){
    return disc(148,185,93,'#fff5ce')+lawn('#9ecabb','#62a598')+
      oval(153,256,109,14,'#43867c')+
      path('#23796b','M151 172Q89 181 79 120Q139 114 151 172Z')+
      path('#56974f','M151 143Q147 89 219 85Q211 141 151 143Z')+
      line('#23695a',5,'M151 190Q141 133 170 118')+
      line('#a0c981',3,'M151 142L197 103M144 166L98 133')+
      coins(146,245,6)+coins(86,250,3)+coins(208,248,4)+
      disc(179,235,32,'#d58d38')+disc(174,235,32,gold)+disc(174,235,25,'#ebaa44')+
      star(174,235,18,'#fff1b1')+star(230,154,14)+star(62,183,8)+star(59,95,11);
  }
  function career(){
    return disc(145,189,102,'#e4bdd3')+star(258,113,13)+star(39,155,9)+
      hill('#b294b3','M-2 224H302')+oval(150,264,135,13,'#937699')+
      rect(49,120,178,121,9,'#3f415f')+rect(57,128,162,100,4,'#fff8ed')+
      rect(66,136,144,82,4,'#d8dced')+disc(76,144,3,'#ec9376')+disc(86,144,3,'#eab969')+
      rect(74,155,65,56,4,'#6775a2')+line('#fff0cb',3,'M91 172l-10 10 10 10m30-20 10 10-10 10m-9-24-11 28')+
      line('#8b7b9d',5,'M151 161h44m-44 13h33m-33 13h40m-40 13h26')+
      path('#c7bfd8','M49 235H227L249 252H24Z')+
      path('#444660','M24 252H249q-1 9-11 9H35q-10 0-11-9')+rect(115,251,43,5,2,'#817a9c')+
      line(paper,8,'M246 219c34-9 31 27-1 25')+
      path('#e99173','M198 210q2 53 24 53h10q21 0 23-53Z')+oval(226.5,210,28.5,7,paper)+
      oval(226.5,212,23,4,'#805651')+star(226,237,10,paper)+line(snow,4,'M237 195c-14-12 13-16 0-29m12 27c-7-8 9-10 2-19');
  }
  function business(){
    return disc(150,178,89,'#ffecbb')+hill('#d49793','M-2 206Q129 245 302 195')+
      hill('#865779','M-2 265Q87 196 194 246Q263 272 302 245')+
      path('#733e68','M108 195C103 236 66 242 20 238Q57 282 150 232Q186 277 275 238Q201 247 184 197Z')+
      path('#b9535f','M133 210Q136 256 79 271Q125 282 145 256L151 295Q180 251 173 214Z')+
      path('#ed9567','M147 213Q151 254 109 268Q143 266 153 240Q184 270 214 267Q167 239 168 209Z')+
      ['','translate(300 0) scale(-1 1)'].map(t=>`<g transform="${t}">`+
        path('#873e59','M144 213Q55 232 34 106Q60 139 111 146L149 196Z')+
        path('#b74e60','M141 204Q50 189 42 86Q65 120 107 133Q147 146 141 204')+
        path('#dc7759','M141 194Q78 176 50 99Q68 119 117 138Q138 148 141 194')+
        path('#f5ae69','M65 115Q127 133 136 173Q111 145 95 150Z')+
        line(gold,3,'M52 139q25 39 61 48M73 184l14 11')+'</g>').join('')+
      path('#87425c','M145 227Q127 219 123 201C116 171 153 164 141 139C135 116 171 107 181 131L194 137L179 143Q152 144 168 168C189 196 174 222 145 227Z')+
      path('#fec56d','M168 167Q187 203 147 227Q176 178 151 155Q171 161 173 142Q166 152 168 167')+
      path('#c87b35','M177 129Q192 130 195 140L176 137Z')+disc(165,129,3,paper)+
      line('#bb525f',3,'M159 120Q145 90 120 102M156 120Q149 83 165 82')+
      disc(120,102,5,'#dc8750')+disc(165,82,5,'#dc8750')+star(210,108,11)+star(91,92,7)+star(151,192,11,gold);
  }
  function learning(){
    return disc(150,191,95,'#f1be89')+hill('#d4866a','M-2 247Q145 187 302 241')+
      oval(147,264,127,13,'#b8614e')+
      path('#803e49','M22 170Q101 150 150 190Q204 150 278 170L261 252Q204 240 150 266Q93 242 39 252Z')+
      path('#f1ce95','M25 164Q97 147 150 183Q203 147 275 164L257 246Q201 232 150 259Q96 233 43 246Z')+
      path(paper,'M36 149Q108 147 150 182Q201 141 264 149L251 236Q190 228 150 254Q105 228 49 236Z')+
      path(snow,'M51 137Q109 138 150 182V253Q110 219 62 221Z')+
      line('#d5966b',3,'M150 183v71M74 163q30 4 54 22M77 179q32 5 52 21M80 195q24 4 37 14M174 182q22-13 47-15M174 197q20-13 48-15M175 211q15-9 32-11')+
      path('#b44b40','M223 152l16-3-7 65-7-11-10 11Z')+star(151,128,19)+star(107,107,9)+star(196,99,10)+star(128,142,6);
  }
  function health(){
    return disc(175,144,55,'#ffefb0')+cloud(14,124,.8)+cloud(226,107,.6)+
      hill('#89b4bd','M-2 181L60 118 107 153 152 120 204 165 259 125 302 164')+
      hill('#518b94','M-2 191L80 148 122 173 204 109 302 195')+
      path('#f3f5e8','M160 143L204 109 239 140 210 128 201 138 193 129Z')+
      hill('#94bf98','M-2 210Q176 157 302 206')+hill('#44897b','M-2 203Q83 193 302 256')+
      path('#ffebbe','M186 189C236 207 98 210 167 236S224 286 202 301H114C191 273 164 263 134 247C66 209 220 205 186 189')+
      pine(258,222,1.1,'#306766')+pine(231,214,.66,'#306766')+pine(39,253,1.32,'#285c61')+pine(74,232,.88,'#285c61')+
      line('#fff0bb',3,'M24 274l3-6m7 4 4-6m212 13 3-6m9 6 4-8M83 250l3-5')+
      line('#457380',2.8,'M100 101q8 0 11 6q3-6 10-6M129 91q5 1 7 5q2-4 7-5');
  }
  function home(){
    return disc(110,161,75,'#fff3be')+cloud(200,121,.8)+lawn('#adc187','#7ca578')+
      pine(263,227,1.5,'#517958')+pine(240,232,1,'#63855c')+disc(52,174,40,'#85a463')+
      line('#745242',6,'M54 234v-66m0 29-19-19m20 10 11-13')+
      rect(191,115,17,50,0,'#9b6551')+path('#f7d8aa','M79 171L126 125 221 168V241H79Z')+
      path('#fff2cd','M79 172L128 120 173 172V241H79Z')+
      path('#bd634c','M64 177L126 109H184L240 177H166L125 132 82 177Z')+
      path('#954639','M64 177L126 109 186 177H166L125 132 82 177Z')+
      rect(97,192,32,49,11,'#457061')+disc(121,219,3,gold)+disc(125,162,11,'#83aab3')+
      rect(138,190,24,28,2,'#83aab3')+rect(185,190,23,28,2,'#83aab3')+
      line(paper,3,'M150 190v28m-11-14h22m36-14v28m-11-14h22')+
      path('#ffe5b6','M98 241C99 260 195 263 135 301H206C245 261 137 253 129 241Z')+
      [18,49,75,202,233,269,290].map((x,i)=>disc(x,252-i%3*7,24,'#416e58')+disc(x,237-i%3*7,5,i%2?gold:'#f69773')+disc(x+10,250,3,paper)).join('');
  }
  function family(){
    return disc(150,183,98,'#ffefcd')+hill('#cea1a7','M-2 241Q130 204 302 236')+
      oval(149,265,114,14,'#b37f87')+
      [0,1].map(i=>{
        const fur=i?'#837987':'#dc8c59',spot=i?'#5e5262':'#b96540';
        return `<g transform="${i?'translate(300 0) scale(-1 1)':'translate(0 0)'}">`+
          path(fur,'M48 236Q50 163 115 170Q162 172 149 258H65Q45 256 48 236')+
          path(paper,'M110 258Q102 190 143 199Q162 217 149 258Z')+
          line(spot,15,'M66 233Q2 184 39 175')+
          '<g transform="rotate(12 101 170)">'+
          path(fur,'M50 169L53 114 86 138Q109 132 119 139L141 116 151 163Q158 211 102 214Q48 213 50 169Z')+
          path('#edaa9b','M59 153L60 128 77 144ZM124 146L138 130 142 154Z')+
          line(spot,5,'M97 139v13m-11-11 2 9m18-9-1 9')+
          line('#4f414a',3,'M79 173q7 8 14 0m22 0q7 8 14 0M104 186q-4 9-10 4m10-4q5 9 11 4')+
          path('#4f414a','M98 182h12l-6 6Z')+line(spot,2,'M68 183l-29-4m28 10-27 4')+
          '</g>'+oval(96,253,23,10,fur)+oval(133,254,15,9,paper)+'</g>';
      }).join('')+
      path('#c46566','M150 121C111 96 143 80 150 96C158 80 189 96 150 121Z')+star(40,102,11)+star(267,132,9);
  }
  function joy(){
    return cloud(18,143,.9)+cloud(213,190,1.2)+disc(249,113,22,'#fff4c2')+
      hill('#a5bdc8','M-2 234L50 185 102 238 172 171 235 220 274 171 302 213')+
      hill('#6e98aa','M-2 198Q87 248 302 250')+hill('#436d87','M-2 302Q89 221 302 220')+
      line('#77514d',3,'M130 201l10 32m30-32-10 32')+
      path('#c9614d','M128 209Q91 168 91 142a59 59 0 0 1 118 0Q209 169 172 209Z')+
      path(paper,'M134 209C62 46 239 46 166 209Z')+
      path('#ea9755','M143 209C106 41 194 41 157 209Z')+
      rect(128,205,44,7,3,'#953f40')+path('#a85f37','M135 227H165L162 247H138Z')+rect(133,226,34,6,2,gold)+
      pine(31,290,1.1,'#35566e')+pine(60,269,.6,'#35566e')+pine(243,301,.96,'#294c67')+pine(278,300,1.4,'#294c67');
  }
  function time(){
    return disc(150,198,116,'#b7abd6')+disc(150,213,101,'#8e82b8')+
      hill('#5f5787','M-2 201Q156 282 302 188')+hill('#453f6e','M-2 275Q214 214 302 269')+
      line('#514571',13,'M112 243l-12 21m88-21 12 21')+disc(150,182,79,'#514571')+
      disc(150,182,72,gold)+disc(150,182,64,paper)+
      Array.from({length:12},(_,i)=>`<g transform="rotate(${i*30} 150 182)">`+line('#8a6896',i%3?3:5,'M150 126v6')+'</g>').join('')+
      line('#514571',7,'M121 167L150 182 181 150')+disc(150,182,7,'#d78159')+
      star(249,135,14)+star(41,187,13,gold)+star(70,116,7)+star(254,234,11,gold)+star(64,245,6)+star(185,91,9,snow);
  }
  const scenes=new Map([
    ['finance',['#d8efdf',finance]],['career',['#f3dfe9',career]],['business',['#f9dfd6',business]],
    ['learning',['#f9e3ce',learning]],['health',['#d8edf0',health]],['home',['#e6edd4',home]],
    ['family',['#f9e0db',family]],['joy',['#dcebf7',joy]],['time',['#ece5f6',time]]
  ]);
  function cover(key){
    const [background,draw]=scenes.get(key)||scenes.get('health');
    return '<svg xmlns="http://www.w3.org/2000/svg" width="100%" height="100%" viewBox="0 0 300 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">'+rect(0,0,300,300,0,background)+draw()+'</svg>';
  }
  root.YearArt={cover};
})(globalThis);
