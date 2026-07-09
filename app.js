// --- Sound Effects Generator (Web Audio API) ---
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();

function playSound(type) {
  try {
    if (audioCtx.state === 'suspended') {
      audioCtx.resume();
    }
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.connect(gain);
    gain.connect(audioCtx.destination);

    if (type === 'receive') {
      // Soft double chime
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, audioCtx.currentTime); // C5
      gain.gain.setValueAtTime(0.1, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.15);

      setTimeout(() => {
        const osc2 = audioCtx.createOscillator();
        const gain2 = audioCtx.createGain();
        osc2.connect(gain2);
        gain2.connect(audioCtx.destination);
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(659.25, audioCtx.currentTime); // E5
        gain2.gain.setValueAtTime(0.1, audioCtx.currentTime);
        gain2.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.15);
        osc2.start();
        osc2.stop(audioCtx.currentTime + 0.15);
      }, 80);
    } else if (type === 'send') {
      // Light swoosh
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(300, audioCtx.currentTime);
      osc.frequency.exponentialRampToValueAtTime(600, audioCtx.currentTime + 0.1);
      gain.gain.setValueAtTime(0.08, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.1);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.1);
    } else if (type === 'heart') {
      // Magical sparkling harp
      const notes = [523.25, 587.33, 659.25, 698.46, 783.99, 880.00, 987.77, 1046.50]; // C5 to C6
      notes.forEach((freq, index) => {
        setTimeout(() => {
          const o = audioCtx.createOscillator();
          const g = audioCtx.createGain();
          o.connect(g);
          g.connect(audioCtx.destination);
          o.type = 'sine';
          o.frequency.setValueAtTime(freq, audioCtx.currentTime);
          g.gain.setValueAtTime(0.06, audioCtx.currentTime);
          g.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + 0.3);
          o.start();
          o.stop(audioCtx.currentTime + 0.3);
        }, index * 50);
      });
    } else if (type === 'shake') {
      // Low rumble
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(80, audioCtx.currentTime);
      osc.frequency.linearRampToValueAtTime(40, audioCtx.currentTime + 0.4);
      gain.gain.setValueAtTime(0.15, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.4);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.4);
    }
  } catch (e) {
    console.log("Audio not supported or blocked: ", e);
  }
}

// --- App State ---
const state = {
  mode: 'story', // 'story' or 'ai'
  yaoiGauge: 0,
  storyChapter: 0, // Current index of story progress
  storyStep: 0,    // Sub-steps inside a chapter
  activeSpeaker: null,
  diary: [],
  aiConfig: {
    apiKey: localStorage.getItem('gemini_api_key') || '',
    model: localStorage.getItem('gemini_model') || 'gemini-2.5-flash',
    googleSearch: localStorage.getItem('gemini_search') !== 'false'
  },
  aiHistory: [] // Conversation history for AI Mode
};

// --- Characters Definitions ---
const CHARACTERS = {
  yukihiro: { name: 'ยูคิฮิโระ (Yukihiro)', avatar: 'assets/yukihiro.jpg', styleClass: 'yukihiro' },
  mao: { name: 'มาโอะ (Mao)', avatar: 'assets/mao.jpg', styleClass: 'mao' },
  kiryu: { name: 'คิริว (Kiryu)', avatar: 'assets/kiryu.jpg', styleClass: 'kiryu' },
  player: { name: 'คุณ (Player)', avatar: 'assets/player.jpg', styleClass: 'player' },
  system: { name: 'ผู้บรรยาย', avatar: '', styleClass: 'system' }
};

// --- Story Script Data ---
const STORY_SCRIPT = [
  {
    // Chapter 0: Intro
    chapterName: "บทนำ: ปาร์ตี้เริ่มต้นขึ้น",
    messages: [
      { sender: 'system', text: "*กลุ่มแชทปาร์ตี้ผู้กล้าและคนครัวส่วนตัว ถูกสร้างขึ้นโดยเวทมนตร์อัญเชิญของคุณ*" },
      { sender: 'yukihiro', text: "เฮ้! ในที่สุดเวทมนตร์สื่อสารก็ทำงานแล้ว! คุยผ่านหน้าต่างนี้สะดวกกว่าตะโกนข้ามป่าเยอะเลยเนอะ" },
      { sender: 'kiryu', text: "เหอะ... ก็แหงล่ะ ถ้าคุยกันปกติ เจ้าบ้าพลังงานเหลืออย่างนายได้ตะโกนจนมอนสเตอร์แห่มาทั้งทวีปแน่ ยูคิฮิโระ" },
      { sender: 'mao', text: "ท่านยูคิฮิโระครับ กรุณาอย่าขยับตัวบ่อยเกินไปในระหว่างเดินเลยนะครับ กระผมได้ชงชาสมุนไพรแช่เย็นไว้ให้แล้ว หากกระหายสามารถเรียกใช้กระผมได้ทันทีครับ" },
      { sender: 'yukihiro', text: "โอ้ว! แต๊งกิ้วนะมาโอะ! นายเนี่ยดูแลฉันดีสุดๆ ไปเลย สมกับเป็นสุดยอดคู่หู!" },
      { sender: 'kiryu', text: "คู่หู? ฉันว่านั่นมันไม่ใช่แค่ดูแลธรรมดาแล้วนะ... กะอีแค่เดินในป่าราบเรียบยังต้องชงชาเย็นให้ประคองป้อนเนี่ย" }
    ],
    choices: [
      {
        text: "ชงเข้มๆ: 'แหม คิริว อิจฉาเขาล่ะสิ? สองคนนี้เขาดูแลกันเป็นพิเศษอยู่แล้วนะ!'",
        gauge: 15,
        diary: { id: 'intro_shipp', title: 'เค้าลางความรัก', desc: 'แซวเรื่องมาโอะดูแลยูคิฮิโระเป็นพิเศษ จนคิริวเบะปากมองบน' },
        nextMessages: [
          { sender: 'player', text: "แหม คิริว อิจฉาเขาล่ะสิ? สองคนนี้เขาดูแลกันเป็นพิเศษอยู่แล้วนะ!" },
          { sender: 'kiryu', text: "อิจฉาบ้านแกเซ่! ฉันแค่รู้สึกว่าตาจะบอดกับความเลี่ยนต่างหากล่ะเฟ้ย!" },
          { sender: 'mao', text: "หามิได้ครับคุณชิปเปอร์ กระผมเพียงแค่ทำหน้าที่ข้ารับใช้ที่ซื่อสัตย์... และถวายชีวิตให้ท่านยูคิฮิโระเท่านั้นครับ" },
          { sender: 'yukihiro', text: "ฮ่าๆๆ คิริวขี้บ่นจังเลยน้า เอาล่ะ คืนนี้เราจะตั้งแคมป์ตรงลานกว้างข้างหน้านะ!" }
        ]
      },
      {
        text: "เน้นป่วน: 'มาโอะ หวงยูคิฮิโระเกินไปหรือเปล่าเนี่ย? คิริวเกือบไม่มีบทแล้วนะ'",
        gauge: 10,
        diary: null,
        nextMessages: [
          { sender: 'player', text: "มาโอะ หวงยูคิฮิโระเกินไปหรือเปล่าเนี่ย? คิริวเกือบไม่มีบทแล้วนะ" },
          { sender: 'mao', text: "กระผมเพียงแต่ให้ความสำคัญกับความปลอดภัยและความสบายของท่านยูคิฮิโระเป็นอันดับแรกเท่านั้นครับ ส่วนคนอื่น... จะเป็นอย่างไรก็สุดแท้แต่โชคชะตา" },
          { sender: 'kiryu', text: "เห็นไหม! ไอ้อดีตจอมมารนี่มันลำเอียงชัดๆ! ฉันเป็นเพื่อนร่วมนอนเตียงข้างๆ นายที่โบสถ์เลยนะเว้ยยูคิฮิโระ!" },
          { sender: 'yukihiro', text: "เอาน่าๆ ทุกคนรักกันดีอยู่แล้ว! ไปตั้งแคมป์กันเถอะ หิวจะแย่แล้ว!" }
        ]
      }
    ]
  },
  {
    // Chapter 1: Camping
    chapterName: "บทที่ 1: แคมป์ไฟใต้แสงจันทร์และเนื้อย่างสูตรพิเศษ",
    messages: [
      { sender: 'system', text: "*ค่ำคืนกลางป่า แสงไฟวับแวมจากกองไฟส่องกระทบใบหน้าของทั้งสามคน กลิ่นเนื้อย่างหอมฉุยลอยอบอวล*" },
      { sender: 'mao', text: "ท่านยูคิฮิโระครับ เนื้อย่างสูตรสมุนไพรป่าสุกได้ที่แล้วครับ กระผมคัดสรรส่วนที่นุ่มที่สุดและซับน้ำมันส่วนเกินออกหมดแล้ว ทานให้อร่อยนะครับ" },
      { sender: 'yukihiro', text: "ว้าววว! สุดยอดเลยมาโอะ! นุ่มละมุนลิ้นมากกก! นายเนี่ยสุดยอดสามี... เอ๊ย สุดยอดพ่อบ้านจริงๆ!" },
      { sender: 'kiryu', text: "เมื่อกี้แกเกือบพูดคำว่าสามีออกมาใช่ไหม? ฉันหูไม่ฟาดใช่ไหม?" },
      { sender: 'mao', text: "หากท่านยูคิฮิโระปรารถนาให้กระผมดำรงตำแหน่งนั้น... กระผมก็พร้อมน้อมรับด้วยความเต็มใจยิ่งครับ" },
      { sender: 'kiryu', text: "เฮ้ย! อย่าเนียนตอบรับสิฟะ!" }
    ],
    choices: [
      {
        text: "ยุให้ป้อน: 'ยูคิฮิโระ! มาโอะอุตส่าห์ตั้งใจย่างขนาดนี้ ป้อนเนื้อมาโอะสักคำสิ!'",
        gauge: 20,
        diary: { id: 'feed_scene', title: 'คำโตๆ หวานเจี๊ยบ', desc: 'ยูคิฮิโระป้อนเนื้อย่างให้มาโอะด้วยความใสซื่อ แต่ทำเอามาโอะหูแดงซาบซึ้ง' },
        nextMessages: [
          { sender: 'player', text: "ยูคิฮิโระ! มาโอะอุตส่าห์ตั้งใจย่างขนาดนี้ ป้อนเนื้อมาโอะสักคำสิ!" },
          { sender: 'yukihiro', text: "เอ๊ะ? จริงด้วยสิ มาโอะก็ยังไม่ได้กินอะไรเลยนี่นา... อะนี่! อ้ามมม กินสิมาโอะ!" },
          { sender: 'system', text: "*ยูคิฮิโระยื่นเนื้อย่างที่ปลายไม้ไปจ่อปากของมาโอะอย่างเป็นธรรมชาติ*" },
          { sender: 'mao', text: "ท่านยูคิฮิโระ... ป้อนกระผม...? (แก้มขยับแดงระเรื่อ ก่อนจะก้มลงคาบเนื้อชิ้นนั้นอย่างทะนุถนอม) ช่างเป็นรสชาติที่วิเศษที่สุดในชีวิตของกระผมเลยครับ" },
          { sender: 'kiryu', text: "พอที! ฉันอิ่มทิพย์แล้ว! ไม่กินแล้วโว้ยยยยเนื้อย่างบ้าบอนี่!" }
        ]
      },
      {
        text: "ชงขำๆ: 'มาโอะ เช็ดมุมปากเลอะน้ำซอสให้ยูคิฮิโระหน่อยสิ เห็นแล้วขัดใจ'",
        gauge: 15,
        diary: null,
        nextMessages: [
          { sender: 'player', text: "มาโอะ เช็ดมุมปากเลอะน้ำซอสให้ยูคิฮิโระหน่อยสิ เห็นแล้วขัดใจ" },
          { sender: 'mao', text: "เป็นความสะเพร่าของกระผมเองครับ (ขมวดเข้าไปใกล้ ขยับนิ้วโป้งเกลี่ยเช็ดมุมปากของยูคิฮิโระเบาๆ อย่างแผ่วเบาและแช่ค้างไว้นานกว่าปกติ)" },
          { sender: 'yukihiro', text: "อ๊ะ... ขอบใจนะมาโอะ นิ้วมือนายอุ่นจังเลยนะ" },
          { sender: 'kiryu', text: "โว้ยยยย! บรรยากาศสีชมพูนี่มันอะไรกันฟะ! กองไฟยังร้อนรนสู้หน้าพวกแกไม่ได้เลย!" }
        ]
      }
    ]
  },
  {
    // Chapter 2: One Bed Room
    chapterName: "บทที่ 2: บ้านพักกลางสายฝนกับเตียงเดี่ยวที่เหลืออยู่",
    messages: [
      { sender: 'system', text: "*พายุฝนกระหน่ำรุนแรง ปาร์ตี้จำต้องหลบเข้าพักในโรงแรมเก่าแก่ในเมืองชายขอบ แต่กลับเหลือเพียงห้องเดียวและเตียงขนาดใหญ่เพียงหลังเดียว*" },
      { sender: 'kiryu', text: "บัดซบจริง โรงแรมบ้าอะไรเหลือแค่ห้องเดี่ยวเตียงเดียวเนี่ย แล้วพวกเราสี่คนจะนอนยังไง?" },
      { sender: 'yukihiro', text: "เอาน่าๆ นอนเบียดกันหน่อยก็อุ่นดีออก! ฉันนอนตรงกลางเอง คิริวนอนซ้าย มาโอะนอนขวา ดีไหม?" },
      { sender: 'mao', text: "ไม่ได้เด็ดขาดครับ! ร่างกายอันทรงเกียรติของท่านยูคิฮิโระไม่ควรแปดเปื้อนกับการนอนเบียดกับคิริว กระผมขอนอนเฝ้ายามที่พื้นข้างเตียงเพื่อปกป้องท่านเองครับ" },
      { sender: 'kiryu', text: "แกด่าตัวประกอบหน้าจืดอย่างฉันอ้อมๆ ใช่ไหมฮะ มาโอะ!" }
    ],
    choices: [
      {
        text: "จัดที่นอนใหม่: 'ไม่ได้นะมาโอะ! ข้างนอกหนาวจะตาย ยูคิฮิโระนอนกอดมาโอะบนเตียงเลยสิ!'",
        gauge: 25,
        diary: { id: 'bed_scene', title: 'ไออุ่นใต้ผ้าห่มผืนเดียวกัน', desc: 'ผลักดันให้ยูคิฮิโระและมาโอะนอนกอดกันบนเตียง คิริวยอมนอนพื้นอย่างสงบ' },
        nextMessages: [
          { sender: 'player', text: "ไม่ได้นะมาโอะ! ข้างนอกหนาวจะตาย ยูคิฮิโระนอนกอดมาโอะบนเตียงเลยสิ!" },
          { sender: 'yukihiro', text: "อืม... จริงด้วยสิ มาโอะตัวเย็นง่ายด้วย ขึ้นมานอนบนเตียงเถอะ! นี่ไง ขยับมาใกล้ๆ สิ ฉันกอดให้อุ่นเอง!" },
          { sender: 'system', text: "*ยูคิฮิโระดึงแขนอดีตจอมมารลงมานอนบนเตียงกว้างแล้วห่มผ้าให้พร้อมกอดเอวอย่างรวดเร็ว*" },
          { sender: 'mao', text: "อ๊ะ... ท่านยูคิฮิโระ (กอดตอบแผ่วเบา ดวงตาสีแดงเปล่งประกายลึกล้ำ) ถ้าเช่นนั้น กระผมขออนุญาตทำหน้าที่มอบความอบอุ่นให้ท่านตลอดทั้งคืนนี้นะครับ..." },
          { sender: 'kiryu', text: "โอเค... ฉันจะไปนอนม้วนตัวที่ซอกตู้เย็น... อย่าเสียงดังรบกวนการนอนของคนธรรมดาอย่างฉันล่ะ" }
        ]
      },
      {
        text: "แกงคิริว: 'ให้คิริวนอนตรงกลาง ยูคิฮิโระนอนขวา มาโอะนอนซ้าย จะได้รักกันสามคนไง'",
        gauge: 5,
        diary: null,
        nextMessages: [
          { sender: 'player', text: "ให้คิริวนอนตรงกลาง ยูคิฮิโระนอนขวา มาโอะนอนซ้าย จะได้รักกันสามคนไง" },
          { sender: 'kiryu', text: "หยุดเลยยยย! แกจะฆ่าฉันทางอ้อมเหรอ! ถ้านอนตรงกลางฉันต้องโดนสายตาพิฆาตของไอ้พ่อบ้านนี่แทงทะลุร่างทั้งคืนแน่ๆ!" },
          { sender: 'mao', text: "ช่างมีปัญญาเฉียบแหลมนะคิริว... รู้ตัวก็ดีแล้วครับ" },
          { sender: 'yukihiro', text: "ฮ่าๆๆ งั้นมาโอะมานอนฝั่งขวาข้างฉันนี่มา นอนเตียงเดียวกันหมดนี่แหละสะดวกดี!" }
        ]
      }
    ]
  },
  {
    // Chapter 3: Dungeon Magic
    chapterName: "บทที่ 3: ดันเจี้ยนลับและเวทมนตร์เสื้อผ้าละลาย",
    messages: [
      { sender: 'system', text: "*ระหว่างสำรวจวิหารโบราณ ยูคิฮิโระเหยียบโดนสวิตช์โบราณ ทันใดนั้นมีแสงสีชมพูประหลาดสว่างวาบละลายเสื้อผ้าไปบางส่วน!*" },
      { sender: 'yukihiro', text: "เหวออออ! เสื้อคลุมตัวเก่งของฉัน! มันสลายไปหมดเลยเหลือแต่เสื้อกล้ามข้างในเนี่ย! ลมโชยเย็นหวิวชะมัด!" },
      { sender: 'kiryu', text: "ไอ้กับดักลามกพรรค์นี้มันยังมีอยู่ในดันเจี้ยนยุคนี้อีกเหรอฟะ! เอ๊ะ... เสื้อฉันก็ขาดตรงหัวไหล่แฮะ" },
      { sender: 'system', text: "*แต่มาโอะที่เสื้อเชิ้ตขาดกระจุยจนเห็นแผงอกแกร่งและกล้ามท้องเรียงตัวสวยงาม ขยับตัวเอาตัวบังยูคิฮิโระทันที*" },
      { sender: 'mao', text: "อันตรายยิ่งนัก! ร่างกายอันงดงามของท่านยูคิฮิโระจะให้สายตาของคนอื่นมองไม่ได้เด็ดขาดครับ! (ดึงเสื้อคลุมยาว of ตัวเองมาสวมทับให้ยูคิฮิโระอย่างมิดชิด)" }
    ],
    choices: [
      {
        text: "กรี๊ดกล้ามมาโอะ: 'มาโอะ! เสื้อขาดจนเห็นซิกแพกแน่นมาก! ยูคิฮิโระหน้าร้อนหมดแล้วนะนั่น!'",
        gauge: 30,
        diary: { id: 'dungeon_scene', title: 'กล้ามเนื้ออดีตจอมมาร', desc: 'ฟินกับฉากเสื้อผ้าขาดในดันเจี้ยน ยูคิฮิโระมองกล้ามอกมาโอะจนหน้าแดงแจ๋' },
        nextMessages: [
          { sender: 'player', text: "มาโอะ! เสื้อขาดจนเห็นซิกแพกแน่นมาก! ยูคิฮิโระหน้าร้อนหมดแล้วนะนั่น!" },
          { sender: 'yukihiro', text: "ม..มาโอะ นายซ่อนหุ่นสุดยอดไว้ใต้ชุดพ่อบ้านตลอดเลยเหรอเนี่ย... (หน้าแดงแปร๊ด แอบเอามือจิ้มกล้ามอกมาโอะ)" },
          { sender: 'mao', text: "หากท่านยูคิฮิโระชอบสัมผัสตัวกระผม... กระผมยินดีให้ท่านสัมผัสได้ทุกส่วนของร่างกาย โดยไม่มีข้อผูกมัดใดๆ ทั้งสิ้นครับ" },
          { sender: 'kiryu', text: "ไอ้พวกบ้ากามเอ๊ยยยย! เกรงใจมอนสเตอร์รอบๆ บ้าง! มันยืนมองจนอายม้วนหางหนีไปหมดแล้ว!" }
        ]
      },
      {
        text: "ส่งเสื้อใหม่: 'รีบใช้เวทมนตร์เสกเสื้อผ้าใหม่เถอะ ก่อนที่ฉันจะเลือดกำเดาไหลหมดตัวตาย'",
        gauge: 15,
        diary: null,
        nextMessages: [
          { sender: 'player', text: "รีบใช้เวทมนตร์เสกเสื้อผ้าใหม่เถอะ ก่อนที่ฉันจะเลือดกำเดาไหลหมดตัวตาย" },
          { sender: 'kiryu', text: "เออ! เห็นด้วยอย่างยิ่ง ยัยนี่เลือดกำเดาไหลทะลักจนเกจความฟินจะล้นจอแล้วเนี่ย!" },
          { sender: 'mao', text: "เข้าใจแล้วครับ (ร่ายเวทสีดำคลุมร่างยูคิฮิโระและตัวเอง ทันใดนั้นชุดพ่อบ้านเนี้ยบกริบและชุดผู้กล้าตัวใหม่ก็ปรากฏขึ้น)" },
          { sender: 'yukihiro', text: "ฮ่าๆๆ สบายตัวขึ้นเยอะเลย ขอบใจนะมาโอะสมเป็นสุดยอดคู่หูของฉันจริงๆ!" }
        ]
      }
    ]
  }
];

// --- Initialize App ---
document.addEventListener('DOMContentLoaded', () => {
  // Load local settings
  document.getElementById('gemini-api-key').value = state.aiConfig.apiKey;
  document.getElementById('gemini-model').value = state.aiConfig.model;
  document.getElementById('enable-google-search').checked = state.aiConfig.googleSearch;

  // Initialize Story Mode
  startStory();
  loadDiary();
  updateYaoiGauge(0);
});

// --- Mode Switching ---
function switchMode(mode) {
  state.mode = mode;
  playSound('send');
  
  const btnStory = document.getElementById('btn-story-mode');
  const btnAI = document.getElementById('btn-ai-mode');
  const storyControls = document.getElementById('story-controls');
  const aiControls = document.getElementById('ai-controls');
  
  if (mode === 'story') {
    btnStory.classList.add('active');
    btnAI.classList.remove('active');
    storyControls.style.display = 'block';
    aiControls.style.display = 'none';
    document.getElementById('chat-room-title').innerText = "ปาร์ตี้ผู้กล้าและคนครัวส่วนตัว (4)";
    document.getElementById('chat-status-text').innerText = "กำลังเดินทางกลางป่า...";
    
    // Clear & restart story mode
    startStory();
  } else {
    btnStory.classList.remove('active');
    btnAI.classList.add('active');
    storyControls.style.display = 'none';
    aiControls.style.display = 'block';
    document.getElementById('chat-room-title').innerText = "ห้องแชทปาร์ตี้ผู้กล้า [AI Mode] (4)";
    document.getElementById('chat-status-text').innerText = "ระวังความเลี่ยนระดับแมกซ์!";
    
    // Update API Key Setup Banner Guide
    updateAIBannerStatus();
    
    // Prepare AI Chat welcome messages if empty
    if (state.aiHistory.length === 0) {
      clearChatUI();
      appendSystemMessage("เข้าสู่ระบบแชท AI คุยได้อิสระ ยูคิฮิโระ มาโอะ และคิริวพร้อมตอบโต้คุณแล้ว!");
      triggerAIChatWelcome();
    }
  }
}

// --- Story Mode Logic ---
function startStory() {
  state.storyChapter = 0;
  state.storyStep = 0;
  state.yaoiGauge = 0;
  updateYaoiGauge(0);
  clearChatUI();
  playChapterMessages();
}

function clearChatUI() {
  document.getElementById('chat-messages').innerHTML = '';
}

function updateYaoiGauge(val) {
  state.yaoiGauge = Math.min(100, Math.max(0, state.yaoiGauge + val));
  document.getElementById('gauge-percent').innerText = `${state.yaoiGauge}%`;
  document.getElementById('gauge-fill').style.width = `${state.yaoiGauge}%`;
  
  // Update Ship status label based on gauge
  const shipStatus = document.getElementById('current-ship-status');
  if (state.yaoiGauge >= 80) {
    shipStatus.innerText = "เรือหลวง: ยูคิฮิโระ x มาโอะ (เรือสำราญนิวเคลียร์!)";
    shipStatus.style.color = "#ff3344";
  } else if (state.yaoiGauge >= 50) {
    shipStatus.innerText = "เรือหลวง: ยูคิฮิโระ x มาโอะ (เรือแล่นฉลุย)";
    shipStatus.style.color = "#ff77aa";
  } else if (state.yaoiGauge >= 20) {
    shipStatus.innerText = "เรือหลวง: ยูคิฮิโระ x มาโอะ (เรือใบติดเทอร์โบ)";
    shipStatus.style.color = "#e5c158";
  } else {
    shipStatus.innerText = "เรือหลวง: ยูคิฮิโระ x มาโอะ (เรือแจวพายเอื่อย)";
    shipStatus.style.color = "#9c93a8";
  }
}

function playChapterMessages() {
  const chapter = STORY_SCRIPT[state.storyChapter];
  if (!chapter) {
    showStoryEnding();
    return;
  }

  document.getElementById('chapter-banner').innerText = `${chapter.chapterName}`;
  const choiceArea = document.getElementById('choice-buttons-area');
  choiceArea.innerHTML = '';
  
  let delay = 0;
  chapter.messages.forEach((msg, idx) => {
    delay += 1000 + Math.random() * 800; // Simulated typing delay
    setTimeout(() => {
      // Show typing indicator
      showTypingIndicator(msg.sender);
      
      setTimeout(() => {
        hideTypingIndicator();
        appendMessage(msg.sender, msg.text);
        highlightActiveSpeaker(msg.sender);
        
        // If this is the last message, render choices
        if (idx === chapter.messages.length - 1) {
          renderStoryChoices(chapter.choices);
        }
      }, 800);
    }, delay);
  });
}

function renderStoryChoices(choices) {
  const choiceArea = document.getElementById('choice-buttons-area');
  choiceArea.innerHTML = '';
  highlightActiveSpeaker(null);

  choices.forEach((choice, index) => {
    const btn = document.createElement('button');
    btn.className = 'choice-btn';
    btn.innerHTML = `
      <span class="choice-number">${index + 1}</span>
      <span>${choice.text}</span>
    `;
    btn.onclick = () => selectStoryChoice(choice);
    choiceArea.appendChild(btn);
  });
}

function selectStoryChoice(choice) {
  playSound('send');
  document.getElementById('choice-buttons-area').innerHTML = '';
  
  if (choice.gauge > 0) {
    updateYaoiGauge(choice.gauge);
    triggerHeartEffect();
    playSound('heart');
  }

  if (choice.diary) {
    unlockDiaryItem(choice.diary);
  }

  appendMessage('player', choice.nextMessages[0].text);
  
  let delay = 800;
  for (let i = 1; i < choice.nextMessages.length; i++) {
    const nextMsg = choice.nextMessages[i];
    delay += 1200 + Math.random() * 800;
    
    setTimeout(() => {
      showTypingIndicator(nextMsg.sender);
      
      setTimeout(() => {
        hideTypingIndicator();
        if (nextMsg.sender === 'kiryu' && (nextMsg.text.includes('โวย') || nextMsg.text.includes('โว้ย') || nextMsg.text.includes('หยุด') || nextMsg.text.includes('ฟะ'))) {
          shakeScreen();
        }
        
        appendMessage(nextMsg.sender, nextMsg.text);
        highlightActiveSpeaker(nextMsg.sender);
        
        if (i === choice.nextMessages.length - 1) {
          setTimeout(() => {
            state.storyChapter++;
            playChapterMessages();
          }, 1500);
        }
      }, 800);
    }, delay);
  }
}

function showStoryEnding() {
  clearChatUI();
  highlightActiveSpeaker(null);
  
  let endingTitle = "";
  let endingDesc = "";
  
  if (state.yaoiGauge >= 80) {
    endingTitle = "ฉากจบระดับทอง: เรือสำราญจิ้นสะท้านโลกันตร์! ❤️✨";
    endingDesc = "ยูคิฮิโระและมาโอะเข้าสู่โหมดคลั่งรักหวานชื่นกลางปาร์ตี้อย่างโจ่งแจ้ง มาโอะจับมือยูคิฮิโระไม่ยอมปล่อย ส่วนคิริวสลบคาแคมป์ไฟด้วยความเหนื่อยใจถาวร ส่วนคุณฟินจนเลือดกำเดาไหลเป็นสัญลักษณ์ธงวายโบกสะบัดไปทั่วทวีป!";
    unlockDiaryItem({ id: 'ending_gold', title: 'ตำนานความจิ้นสะท้านโลกันตร์', desc: 'ปลดล็อกฉากจบที่หวานเลี่ยนที่สุดจนคิริวยอมแพ้ต่อการขัดขวาง' });
  } else if (state.yaoiGauge >= 40) {
    endingTitle = "ฉากจบระดับเงิน: เรือใบแล่นชิว แอบฟินในซอกเงียบ ⛵";
    endingDesc = "ยูคิฮิโระเริ่มมีท่าทางเก้ๆ กังๆ และหน้าแดงเวลาอยู่ใกล้มาโอะบ่อยขึ้น ขณะที่มาโอะแอบยิ้มด้วยความพึงพอใจ คิริวยังทำหน้าที่ Straight-man บ่นรำคาญต่อไป แต่เรือของคุณกำลังมุ่งหน้าสู่ฝั่งฝันอย่างมั่นคง!";
  } else {
    endingTitle = "ฉากจบระดับทั่วไป: เรือเกลือลอยเคว้งคว้าง 🌊";
    endingDesc = "ยูคิฮิโระยังคงเป็นผู้กล้าซื่อบื้อที่มองว่ามาโอะเป็นเพื่อนสนิทที่สุด มาโอะยังก้มหน้าก้มตาดูแลอย่างนอบน้อมโดยไม่กล้าก้าวข้ามเส้น คิริวรู้สึกโล่งอกที่รอดตายจากความเลี่ยน... พยายามชงใหม่ในรอบหน้านะจ๊ะสาววาย!";
  }
  
  appendSystemMessage(`--- จบการเดินทางของปาร์ตี้ ---<br><br><strong>${endingTitle}</strong><br>${endingDesc}`);
  
  const choiceArea = document.getElementById('choice-buttons-area');
  choiceArea.innerHTML = `
    <button class="choice-btn" onclick="startStory()">
      <span class="choice-number"><i class="fa-solid fa-rotate-left"></i></span>
      <span>เล่นใหม่อีกครั้งเพื่อสะสมความฟิน</span>
    </button>
  `;
}

// --- Typing Indicator ---
function showTypingIndicator(sender) {
  hideTypingIndicator();
  
  const chatContainer = document.getElementById('chat-messages');
  const indicator = document.createElement('div');
  indicator.className = `message ${sender} typing-msg-temp`;
  
  const char = CHARACTERS[sender];
  const avatarHTML = char.avatar ? `<img src="${char.avatar}" class="msg-avatar">` : '';
  
  indicator.innerHTML = `
    ${avatarHTML}
    <div class="msg-bubble-wrapper">
      <span class="msg-sender">${char.name} กำลังพิมพ์...</span>
      <div class="typing-indicator">
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
        <div class="typing-dot"></div>
      </div>
    </div>
  `;
  chatContainer.appendChild(indicator);
  chatContainer.scrollTop = chatContainer.scrollHeight;
}

function hideTypingIndicator() {
  const elements = document.getElementsByClassName('typing-msg-temp');
  while(elements.length > 0){
    elements[0].parentNode.removeChild(elements[0]);
  }
}

// --- Messages rendering ---
function appendMessage(sender, text) {
  const chatContainer = document.getElementById('chat-messages');
  const messageDiv = document.createElement('div');
  messageDiv.className = `message ${sender}`;
  
  const char = CHARACTERS[sender];
  const avatarHTML = char.avatar ? `<img src="${char.avatar}" class="msg-avatar">` : '';
  
  const formattedText = text.replace(/\n/g, '<br>');

  messageDiv.innerHTML = `
    ${avatarHTML}
    <div class="msg-bubble-wrapper">
      <span class="msg-sender">${char.name}</span>
      <div class="msg-bubble">${formattedText}</div>
    </div>
  `;
  chatContainer.appendChild(messageDiv);
  chatContainer.scrollTop = chatContainer.scrollHeight;
  
  if (sender !== 'player') {
    playSound('receive');
  }
}

function appendSystemMessage(text) {
  const chatContainer = document.getElementById('chat-messages');
  const messageDiv = document.createElement('div');
  messageDiv.className = 'message system';
  messageDiv.innerHTML = `
    <div class="msg-bubble">${text}</div>
  `;
  chatContainer.appendChild(messageDiv);
  chatContainer.scrollTop = chatContainer.scrollHeight;
}

function highlightActiveSpeaker(sender) {
  const cards = document.querySelectorAll('.char-card');
  cards.forEach(card => card.classList.remove('talking'));
  
  if (sender && sender !== 'player' && sender !== 'system') {
    const activeCard = document.getElementById(`card-${sender}`);
    if (activeCard) {
      activeCard.classList.add('talking');
    }
  }
}

// --- Special Effects ---
function shakeScreen() {
  playSound('shake');
  const chatBox = document.getElementById('chat-messages');
  chatBox.classList.add('earthquake');
  setTimeout(() => {
    chatBox.classList.remove('earthquake');
  }, 500);
}

function triggerHeartEffect() {
  const container = document.getElementById('heart-container');
  const numHearts = 15;
  for (let i = 0; i < numHearts; i++) {
    const heart = document.createElement('div');
    heart.className = 'fa-solid fa-heart floating-heart';
    heart.style.left = `${Math.random() * 100}vw`;
    heart.style.animationDelay = `${Math.random() * 0.8}s`;
    heart.style.fontSize = `${0.8 + Math.random() * 1.5}rem`;
    heart.style.color = `hsl(${330 + Math.random() * 30}, 100%, 70%)`;
    
    container.appendChild(heart);
    setTimeout(() => {
      heart.remove();
    }, 2500);
  }
}

// --- Settings Modal ---
function openSettings() {
  document.getElementById('modal-settings').style.display = 'flex';
}

function closeSettings() {
  document.getElementById('modal-settings').style.display = 'none';
}

function updateAIBannerStatus() {
  const banner = document.getElementById('ai-status-banner');
  if (!banner) return;
  
  if (state.aiConfig.apiKey) {
    banner.style.padding = '10px 15px';
    banner.innerHTML = `<i class="fa-solid fa-circle-check text-gold"></i> <strong>ระบบ AI อัจฉริยะพร้อมใช้งานแล้ว!</strong> เริ่มคุยและถามคำถามได้ตามใจชอบเลยครับ`;
  } else {
    banner.style.padding = '0';
    banner.innerHTML = `
      <div class="setup-guide-card">
        <h4><i class="fa-solid fa-circle-info text-gold"></i> วิธีเปิดใช้งานสมอง AI อัจฉริยะ (คุยรู้เรื่อง 100%)</h4>
        <ol>
          <li>รับ API Key ฟรีได้จาก <a href="https://aistudio.google.com/" target="_blank" class="link-gold">Google AI Studio <i class="fa-solid fa-arrow-up-right-from-square"></i></a></li>
          <li>คลิกปุ่ม <strong>ตั้งค่า (รูปเกียร์ ⚙️)</strong> ที่แถบสีดำมุมบนขวาของหน้านี้</li>
          <li>วาง API Key ที่คัดลอกมาลงในช่อง แล้วกด <strong>บันทึก</strong></li>
        </ol>
        <p class="guide-note">เพียงเท่านี้ ปาร์ตี้ผู้กล้าก็จะคุยโต้ตอบรู้เรื่อง เข้าใจบริบท ทันมุก และคิดเลขได้อย่างชาญฉลาด!</p>
      </div>
    `;
  }
}

function saveSettings() {
  const key = document.getElementById('gemini-api-key').value.trim();
  const model = document.getElementById('gemini-model').value;
  const search = document.getElementById('enable-google-search').checked;
  
  state.aiConfig.apiKey = key;
  state.aiConfig.model = model;
  state.aiConfig.googleSearch = search;
  
  localStorage.setItem('gemini_api_key', key);
  localStorage.setItem('gemini_model', model);
  localStorage.setItem('gemini_search', search);
  
  closeSettings();
  
  if (state.mode === 'ai') {
    updateAIBannerStatus();
    // Reset history and restart welcome chat session to clear any invalid turns and test the new key immediately!
    state.aiHistory = [];
    clearChatUI();
    appendSystemMessage("🔄 รีเซ็ตการเชื่อมต่อห้องแชท AI สำเร็จ! กำลังเริ่มจำลองการเชื่อมต่อใหม่...");
    triggerAIChatWelcome();
  }
}

// --- Diary Modal ---
function openDiary() {
  document.getElementById('modal-diary').style.display = 'flex';
  renderDiaryList();
}

function closeDiary() {
  document.getElementById('modal-diary').style.display = 'none';
}

const DEFAULT_DIARY_MOMENTS = [
  { id: 'intro_shipp', title: 'เค้าลางความรัก', desc: 'แซวเรื่องมาโอะดูแลยูคิฮิโระเป็นพิเศษ จนคิริวเบะปากมองบน' },
  { id: 'feed_scene', title: 'คำโตๆ หวานเจี๊ยบ', desc: 'ยูคิฮิโระป้อนเนื้อย่างให้มาโอะด้วยความใสซื่อ แต่ทำเอามาโอะหูแดงซาบซึ้ง' },
  { id: 'bed_scene', title: 'ไออุ่นใต้ผ้าห่มผืนเดียวกัน', desc: 'ผลักดันให้ยูคิฮิโระและมาโอะนอนกอดกันบนเตียง คิริวยอมนอนพื้นอย่างสงบ' },
  { id: 'dungeon_scene', title: 'กล้ามเนื้ออดีตจอมมาร', desc: 'ฟินกับฉากเสื้อผ้าขาดในดันเจี้ยน ยูคิฮิโระมองกล้ามอกมาโอะจนหน้าแดงแจ๋' },
  { id: 'ending_gold', title: 'ตำนานความจิ้นสะท้านโลกันตร์', desc: 'ปลดล็อกฉากจบที่หวานเลี่ยนที่สุดจนคิริวยอมแพ้ต่อการขัดขวาง' }
];

function loadDiary() {
  const saved = localStorage.getItem('fujoshi_diary');
  if (saved) {
    state.diary = JSON.parse(saved);
  } else {
    state.diary = [];
  }
}

function unlockDiaryItem(moment) {
  if (!state.diary.includes(moment.id)) {
    state.diary.push(moment.id);
    localStorage.setItem('fujoshi_diary', JSON.stringify(state.diary));
    appendSystemMessage(`🌟 [สมุดบันทึกสาววาย] ปลดล็อกโมเมนต์สำคัญ: <strong>${moment.title}</strong>!`);
  }
}

function renderDiaryList() {
  const container = document.getElementById('unlocked-moments-list');
  container.innerHTML = '';
  
  DEFAULT_DIARY_MOMENTS.forEach(moment => {
    const isUnlocked = state.diary.includes(moment.id);
    const item = document.createElement('div');
    item.className = `diary-item ${isUnlocked ? 'unlocked' : ''}`;
    
    item.innerHTML = `
      <div class="diary-icon">
        <i class="fa-solid ${isUnlocked ? 'fa-heart' : 'fa-lock'}"></i>
      </div>
      <div class="diary-info">
        <div class="diary-title">${isUnlocked ? moment.title : 'โมเมนต์ปริศนาที่ยังไม่เปิดเผย'}</div>
        <div class="diary-desc">${isUnlocked ? moment.desc : 'ทำคะแนนความฟินใน Story Mode เพื่อปลดล็อกสิ่งนี้'}</div>
      </div>
    `;
    container.appendChild(item);
  });
}

// --- AI Chat Mode Implementation ---
function triggerAIChatWelcome() {
  state.aiHistory = []; // Reset history so we start clean
  
  setTimeout(() => {
    showTypingIndicator('yukihiro');
    setTimeout(() => {
      hideTypingIndicator();
      appendMessage('yukihiro', "เย้! เข้ามาในห้องแชทเสรีแล้ว! ยินดีต้อนรับนะชิปเปอร์ มีเรื่องอะไรอยากเล่าให้พวกเราฟังไหม หรือจะให้ถามอะไรก็ได้เลยนะ!");
      
      setTimeout(() => {
        showTypingIndicator('mao');
        setTimeout(() => {
          hideTypingIndicator();
          appendMessage('mao', "กระผมจะคอยจัดแจงอาหารว่างและดูแลความสะดวกในระหว่างการพูดคุยนี้เองครับ... หากมีข้อมูลอะไรจากโลกมนุษย์ที่อยากให้กระผมหาให้ ก็แจ้งได้เลยนะครับ");
          
          if (!state.aiConfig.apiKey) {
            setTimeout(() => {
              showTypingIndicator('kiryu');
              setTimeout(() => {
                hideTypingIndicator();
                appendMessage('kiryu', "เฮ้ย! แต่เดี๋ยวก่อนนะ ยัยชิปเปอร์! ถ้าแกยังไม่ได้ใส่ Gemini API Key ไว้ล่ะก็ พวกเราก็จะโต้ตอบกับแกด้วยข้อความจำลองทื่อๆ เท่านั้นนะเฟ้ย!\n\nถ้าอยากคุยรู้เรื่อง เข้าใจบริบท ทันโลก และคำนวณเลขได้จริงๆ ให้ไปเอา API Key ฟรีที่ Google AI Studio (ใช้บัญชี Google ทั่วไป) แล้วเอามาวางในกล่อง ตั้งค่า ⚙️ (รูปเกียร์ขวาบน) แล้วกดบันทึกซะล่ะ! รีบทำซะ ฉันอยากฉลาดใจจะขาดแล้ว!");
              }, 1200);
            }, 1000);
          }
        }, 1000);
      }, 1200);
    }, 800);
  }, 1000);
}

function handleMockAIChat(userText) {
  state.aiHistory.push({ role: 'user', parts: [{ text: userText }] });
  
  // Clean text for matching
  const txt = userText.toLowerCase().trim();
  
  let replies = [];
  
  // 1. Math Parser Intent
  const mathRegex = /(\d+)\s*([\+\-\*\/]|บวก|ลบ|คูณ|หาร)\s*(\d+)/;
  const mathMatch = txt.match(mathRegex);
  
  if (mathMatch) {
    const num1 = parseInt(mathMatch[1]);
    const num2 = parseInt(mathMatch[3]);
    const opRaw = mathMatch[2];
    let opThai = opRaw;
    let res = 0;
    
    if (opRaw === '+' || opRaw === 'บวก') {
      res = num1 + num2;
      opThai = 'บวก';
    } else if (opRaw === '-' || opRaw === 'ลบ') {
      res = num1 - num2;
      opThai = 'ลบ';
    } else if (opRaw === '*' || opRaw === 'คูณ') {
      res = num1 * num2;
      opThai = 'คูณ';
    } else if (opRaw === '/' || opRaw === 'หาร') {
      res = num2 !== 0 ? (num1 / num2).toFixed(2) : 'หาค่าไม่ได้';
      opThai = 'หาร';
    }
    
    replies = [
      { sender: 'yukihiro', text: `เอ๋... ${num1} ${opThai} ${num2} เหรอ... (ขมวดคิ้วคิดเลขนับนิ้วมือยุกยิก)... อ๋อ! ได้ ${res} ใช่ไหมล่ะ! ฉันฉลาดใช่ไหมมาโอะ!` },
      { sender: 'mao', text: `เก่งกาจมากครับท่านยูคิฮิโระ! สมกับเป็นท่านผู้กล้าที่ยอดเยี่ยมที่สุดของกระผม ตอบได้อย่างถูกต้องแม่นยำไม่มีที่ติเลยครับ` },
      { sender: 'kiryu', text: `เฮ้ย! คิดเลขประถมแค่นี้ต้องอวยกันปานประหนึ่งกู้โลกสำเร็จเลยเรอะ! แล้วแกแอบนับนิ้วทำไมฟะยูคิฮิโระ!` }
    ];
  }
  // 2. Date Intent
  else if (txt.includes('วันที่เท่าไร') || txt.includes('วันอะไร') || txt.includes('วันนี้วัน') || txt.includes('วันที่เท่าไหร่') || txt.includes('วันไหน')) {
    const dateStr = new Date().toLocaleDateString('th-TH', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
    replies = [
      { sender: 'yukihiro', text: `วันนี้ตรงกับ ${dateStr} ล่ะ! เป็นวันที่เหมาะกับการออกผจญภัยล่ามอนสเตอร์สุดๆ!` },
      { sender: 'mao', text: `วันนี้คือ ${dateStr} ครับท่านยูคิฮิโระ การได้ตื่นมาชงชาเย็นและดูแลความสุขของท่านในวันนี้นับเป็นวาสนาสูงสุดของกระผมครับ` },
      { sender: 'kiryu', text: `วันนี้คือ ${dateStr} งั้นเหรอ... ทำไมวันเวลามันผ่านไปช้าจังฟะ อยากกลับโลกมนุษย์ไปนอนเปิดแอร์เล่นเกมจะแย่แล้ว` }
    ];
  }
  // 3. Time Intent
  else if (txt.includes('กี่โมง') || txt.includes('เวลาเท่าไร') || txt.includes('เวลาอะไร') || txt.includes('เวลาเท่าไหร่') || txt.includes('กี่ทุ่ม') || txt.includes('กี่โมงแล้ว')) {
    const timeStr = new Date().toLocaleTimeString('th-TH', { hour: '2-digit', minute: '2-digit' }) + ' น.';
    replies = [
      { sender: 'yukihiro', text: `ตอนนี้เวลา ${timeStr} แล้วล่ะ! ได้เวลาของว่างหรือยังนะ ท้องฉันร้องจ๊อกๆ แล้ว!` },
      { sender: 'mao', text: `ขณะนี้เวลา ${timeStr} ครับท่านยูคิฮิโระ กระผมได้อบคุกกี้และชงชาอุ่นๆ เตรียมพร้อมเสิร์ฟให้ท่านทันทีครับ` },
      { sender: 'kiryu', text: `เวลา ${timeStr} แล้วเหรอ... พึ่งจะเท่านั้นเองเรอะ ฉันเดินจนปวดขาไปหมดแล้ว ขอพักตรงใต้ต้นไม้นี้สักชั่วโมงเถอะ!` }
    ];
  }
  // 4. Doing Status Intent (What are you doing?)
  else if (txt.includes('ทำอะไร') || txt.includes('ทำไร') || txt.includes('ทำอะไรอยู่') || txt.includes('ทำไรอยู่')) {
    replies = [
      { sender: 'yukihiro', text: "ฉันกำลังกางดาบเดินฟันยอดไม้แก้เบื่ออยู่ล่ะ! แล้วพวกนายทำอะไรอยู่เหรอ?" },
      { sender: 'mao', text: "กระผมกำลังประคองเดินเคียงข้างเพื่อพยุงท่านยูคิฮิโระไม่ให้สะดุด และคอยซับเหงื่อให้อย่างใกล้ชิดครับ" },
      { sender: 'kiryu', text: "ส่วนฉันกำลังหิ้วหม้อต้มชา กระเป๋าเดินทางใบยักษ์ของพวกแกเดินตามต้อยๆ นี่ไง! นังชิปเปอร์ถามหาอะไรฟะ!" }
    ];
  }
  // 5. Location Intent (Where are you?)
  else if (txt.includes('ที่ไหน') || txt.includes('อยู่ไหน') || txt.includes('อยู่ที่ไหน')) {
    replies = [
      { sender: 'yukihiro', text: "พวกเรากำลังเดินลุยป่าเวทมนตร์เรืองแสงอยู่ล่ะ! แถวนี้มีหิ่งห้อยสีทองลอยเต็มเลย สวยสุดยอด!" },
      { sender: 'mao', text: "ปาร์ตี้ของท่านยูคิฮิโระอยู่ป่าชั้นนอกครับ หากท่านยูคิฮิโระชอบหิ่งห้อย กระผมจะร่ายมนตร์จับมาให้ท่านประดับในห้องนอนคืนนี้ครับ" },
      { sender: 'kiryu', text: "ฉันอยู่ท่ามกลางคนคลั่งรักสองคนนี้ไง... อึกอัดจนแทบจะสำลักความเลี่ยนตายวันละแปดรอบอยู่แล้วเฟ้ย!" }
    ];
  }
  // 6. Character Advantage / Intro Intent
  else if (txt.includes('ข้อดี') || txt.includes('ประวัติ') || txt.includes('ข้อมูล') || txt.includes('ดีอะไร') || txt.includes('เก่งตรงไหน') || txt.includes('แนะนำตัว')) {
    replies = [
      { sender: 'yukihiro', text: "ข้อดีของฉันคือความแข็งแกร่งและร่าเริงสุดๆ! ส่วนข้อดีของมาโอะคือคอยทำกับข้าวอร่อยและตามใจฉันทุกอย่างเลยล่ะ!" },
      { sender: 'mao', text: "ข้อดีของกระผมมีเพียงข้อเดียว คือความภักดีและอุทิศตนเพื่อรับใช้ท่านยูคิฮิโระไปจนแก่เฒ่าครับ" },
      { sender: 'kiryu', text: "ส่วนข้อดีของฉันคือการเป็นคนธรรมดาที่มีสติสัมปชัญญะสูงที่สุดในกลุ่มนี้! ถ้าไม่มีฉันคอยเบรกความจิ้นพวกแกบ้าไปนานแล้ว!" }
    ];
  }
  // 7. Complaint / Meta-intelligence Intent
  else if (txt.includes('คนละทาง') || txt.includes('ไม่ตรง') || txt.includes('ไม่ฉลาด') || txt.includes('ไม่รู้เรื่อง') || txt.includes('บอทโง่') || txt.includes('บ๊อตโง่') || txt.includes('คิดเลขไม่เป็น') || txt.includes('เปลี่ยนเรื่อง') || txt.includes('คุยอะไร') || txt.includes('คนละเรื่อง') || txt.includes('ถามอย่างตอบอย่าง') || txt.includes('ไม่ตรงคำถาม') || txt.includes('โง่')) {
    replies = [
      { sender: 'kiryu', text: "อ้าว... โดนจับได้แล้วเรอะ! (หัวเราะขำแห้ง) ก็บอกแล้วไงว่าเราเป็นแค่อิมเมจจำลองในโค้ด JavaScript ของหน้าเว็บเฉยๆ ถ้าแกไม่ยอมใส่ Gemini API Key ที่หน้าตั้งค่ามุมขวาบน พวกเราก็ประมวลผลความฉลาดจริงๆ ไม่ได้หรอกฟะ!" },
      { sender: 'yukihiro', text: "เอ๋? แปลว่าพวกเราคุยกันไม่รู้เรื่องเหรอเนี่ย? ขอโทษน้าาา หัวสมองผู้กล้าสายบุกทะลวงแบบฉันก็ประมวลผลช้าแบบนี้แหละ แหะๆ" },
      { sender: 'mao', text: "ต้องกราบขออภัยด้วยครับคุณชิปเปอร์ หากระบบเวทมนตร์อัจฉริยะยังไม่ได้เปิดใช้งานด้วย API Key กระผมก็ทำได้เพียงตอบตามข้อมูลจำลองที่เตรียมไว้เท่านั้นครับ" }
    ];
  }
  // 8. Novel Review Intent (Is the novel fun?)
  else if ((txt.includes('นิยาย') || txt.includes('เรื่องนี้') || txt.includes('พ่อบ้านจอมมาร')) && (txt.includes('สนุก') || txt.includes('ดี') || txt.includes('ชอบ'))) {
    replies = [
      { sender: 'yukihiro', text: "สนุกสุดๆ ไปเลยล่ะ! นิยายเรื่องนี้เต็มไปด้วยการเดินทางที่น่าตื่นเต้น และอาหารว่างฝีมือมาโอะที่โคตรอร่อยเลย!" },
      { sender: 'mao', text: "ตราบใดที่คุณชิปเปอร์และท่านยูคิฮิโระรู้สึกพึงพอใจ กระผมก็น้อมรับด้วยความสุขยิ่งครับ กระผมจะคอยดูแลท่านยูคิฮิโระในทุกๆ ตอนต่อไปครับ" },
      { sender: 'kiryu', text: "สนุกกับผีดิฟะ! ฉันโดนพวกแกงเป็นเดอะแบกและโดนพลังความเลี่ยนของพวกแกถล่มแทบทุกตอนเนี่ย! แต่เพื่อผู้อ่าน... ฉันจะยอมโดนแกงต่อก็ได้ (ถอนหายใจยาว)" }
    ];
  }
  // 9. General Novel / Author Intent
  else if (txt.includes('นิยาย') || txt.includes('พ่อบ้านจอมมาร') || txt.includes('kumayu') || txt.includes('ผู้แต่ง') || txt.includes('คนเขียน') || txt.includes('แต่ง')) {
    replies = [
      { sender: 'kiryu', text: "เฮ้ย! นั่นมันนิยายที่ kumayu แต่งนี่นา! อย่าบอกนะว่าแกคือผู้เขียนที่ชอบเขียนแกงฉันน่ะ... ช่วยเขียนให้ฉันมีบทเท่ๆ ปล่อยพลังเทพกว่านี้ได้ไหมฟะ!" },
      { sender: 'yukihiro', text: "เอ๋? นิยายชื่อ 'พ่อบ้านจอมมาร' เหรอ? ฟังดูน่าสนุกจัง! มีฉันโผล่ไปเป็นพระเอกสุดเท่ด้วยใช่ไหมล่าาา!" },
      { sender: 'mao', text: "ไม่ว่าจะเป็นในมิติไหน หรือในหน้ากระดาษเรื่องเล่าใดๆ กระผมก็สัญญาว่าจะคอยปรนนิบัติและปกป้องเคียงข้างท่านยูคิฮิโระตลอดไปครับคุณชิปเปอร์" }
    ];
  }
  // 10. Kiryu Search Intent
  else if (txt.includes('คิริว') || txt.includes('ไปไหน') || txt.includes('หาย')) {
    replies = [
      { sender: 'kiryu', text: "ฉันก็อยู่ตรงนี้ไง! เลิกถามหาฉันแล้วเรียก 'คิริวจัง' สักทีเถอะ มันน่าขนลุกนะเฟ้ย! ฉันเป็นถึงอดีตคนธรรมดา... เอ๊ย เป็นจอมมารเชียวนะ!" },
      { sender: 'yukihiro', text: "ฮ่าๆๆ คิริวโวยวายอีกแล้ว ขี้บ่นเหมือนเดิมเลยน้า สงสัยกลัวตกกระป๋อง" },
      { sender: 'mao', text: "หากคิริวหายตัวไป กระผมคิดว่าไม่ส่งผลกระทบใดๆ กับการเดินทางและการปรุงอาหารรสเลิศให้ท่านยูคิฮิโระครับ สบายใจได้" }
    ];
  }
  // 11. Relationship / Shipper Intent
  else if (txt.includes('ยูคิฮิโระ') || txt.includes('มาโอะ') || txt.includes('จีบ') || txt.includes('จิ้น') || txt.includes('วาย') || txt.includes('คู่') || txt.includes('ชง') || txt.includes('ฟิน')) {
    replies = [
      { sender: 'yukihiro', text: "ฉันกับมาโอะเหรอ? พวกเราเป็นคู่หูที่สนิทที่สุดในโลกเลยล่ะ! ไปไหนไปกันตลอด และมาโอะก็เข้าใจฉันที่สุดเลย!" },
      { sender: 'mao', text: "เป็นพระกรุณาธิคุณครับท่านยูคิฮิโระ... สำหรับกระผมแล้ว รอยยิ้มของท่านยูคิฮิโระคือสิ่งเดียวที่สำคัญที่สุดในโลกใบนี้ครับ" },
      { sender: 'kiryu', text: "เนี่ย! ดูพวกมันสิ! คุยได้ไม่ถึงสามคำก็วกกลับมาจีบกันเองอีกแล้ว ยัยชิปเปอร์รีบเอาสมุดจิ้นขึ้นมาจดด่วนเลยไป๊! จอจะเปลี่ยนเป็นสีชมพูอยู่แล้ว!" }
    ];
  }
  // 12. Love / Romance Intent
  else if (txt.includes('รัก') || txt.includes('ชอบ') || txt.includes('แฟน') || txt.includes('แต่งงาน')) {
    replies = [
      { sender: 'mao', text: "ความรักและความภักดีของกระผมที่มีต่อท่านยูคิฮิโระนั้น ลึกล้ำยิ่งกว่าหุบเหวแห่งโลกปีศาจเสียอีกครับ... ไม่มีวันแปรผันแน่นอน" },
      { sender: 'yukihiro', text: "เอ๋... พูดอะไรน่ะมาโอะ? (หน้าแดงเล็กน้อย) ฉันก็ชอบอยู่กับมาโอะเหมือนกันนะ! ชอบกินแกงกะหรี่กับสมุนไพรแช่เย็นฝีมือนายที่สุดเลย!" },
      { sender: 'kiryu', text: "พวกแกช่วยเกรงใจป่าเขาลำเนาไพร และคนโสดหน้าจืดคนนี้หน่อยเถอะ! ฉันจะอ้วกเป็นสายรุ้งแล้ว!" }
    ];
  }
  // 13. Hunger / Food Intent
  else if (txt.includes('หิว') || txt.includes('อาหาร') || txt.includes('สเต็ก') || txt.includes('กิน') || txt.includes('ชา') || txt.includes('เนื้อ') || txt.includes('กับข้าว')) {
    replies = [
      { sender: 'yukihiro', text: "พูดเรื่องหิวแล้วท้องร้องเลย! มาโอะทำสเต็กเนื้อย่างสมุนไพรป่าอร่อยสุดยอดเลยนะ! คุณอยากกินด้วยกันไหม!" },
      { sender: 'mao', text: "กระผมเตรียมของว่างไว้แล้วครับ สำหรับคุณชิปเปอร์มีคุกกี้รสเลิศ ส่วนของท่านยูคิฮิโระ... กระผมจัดแจงสเต็กเนื้อส่วนที่นุ่มที่สุดไว้ให้ครับ" },
      { sender: 'kiryu', text: "แล้วสเต็กของฉันล่ะ? อ๋อ ลืมไป ตัวประกอบอย่างฉันคงได้กินแค่เศษผักเหลือๆ สินะ... ชะตากรรมคนธรรมดามันช่างโหดร้าย" }
    ];
  }
  // 14. Demon King Intent
  else if (txt.includes('จอมมาร')) {
    replies = [
      { sender: 'kiryu', text: "จอมมารเหรอ... เฮ้อ การเป็นจอมมารมันเหนื่อยนะเว้ย! ต้องแบกรับภาระตั้งหลายอย่างแถมยังมี Imposter Syndrome อีก รู้ไหมว่าการเป็นเดอะแบกมันไม่ง่ายเลย!" },
      { sender: 'mao', text: "ในฐานะอดีตจอมมาร กระผมขอยืนยันว่าการได้รีดเสื้อนักเรียนและต้มชาสมุนไพรเย็นให้ท่านยูคิฮิโระ... มีความสุขและสงบกว่าการครองบัลลังก์มืดเป็นไหนๆ ครับ" },
      { sender: 'yukihiro', text: "จอมมารก็น่ารักออกนะ! ไม่เห็นน่ากลัวเลยเนอะมาโอะ! โดยเฉพาะมาโอะตอนกวาดบ้านเนี่ยนะ ฮ่าๆๆ" }
    ];
  }
  // 15. Greeting Intent
  else if (txt.includes('สวัสดี') || txt.includes('หวัดดี') || txt.includes('ฮัลโหล') || txt.includes('ทักทาย') || txt.includes('hello') || txt.includes('hi')) {
    replies = [
      { sender: 'yukihiro', text: "สวัสดีน้าาา! วันนี้มาเดินคุยเล่นในป่าด้วยกันไหม อากาศกำลังเย็นสบายเลยล่ะ!" },
      { sender: 'mao', text: "กระผมยินดีต้อนรับครับคุณชิปเปอร์ กระผมพึ่งเตรียมชารอยบอสแช่เย็นรสชาติดีเสร็จพอดีครับ รับน้ำชาก่อนไหมครับ" },
      { sender: 'kiryu', text: "เออ หวัดดี... ยัยชิปเปอร์ หวังว่าวันนี้แกคงไม่ได้วางแผนชงอะไรพิลึกๆ อีกนะ" }
    ];
  }
  // 16. Praise / Compliment Intent (Fixed Thai substring match bug for 'เท่' inside 'เท่าไร')
  else if (txt.includes('เก่ง') || txt.includes('ฉลาด') || txt.includes('หล่อ') || txt.includes('น่ารัก') || (txt.includes('เท่') && !txt.includes('เท่า'))) {
    replies = [
      { sender: 'yukihiro', text: "จริงเหรอ! ฮ่าๆๆ ขอบใจนะ! ชมแบบนี้ฉันเขินแย่เลย นายเองก็น่ารักดีนะ!" },
      { sender: 'mao', text: "คำชมเหล่านั้นกระผมขอมอบให้ท่านยูคิฮิโระทั้งหมดครับ สำหรับกระผมแล้วท่านยูคิฮิโระคือผู้ที่สง่างามและเท่ที่สุดครับ" },
      { sender: 'kiryu', text: "เหอะ... ชมคนอื่นเข้าไป ปล่อยให้ฉันรับดาเมจความเลี่ยนแบกปาร์ตี้อย่างโดดเดี่ยวต่อไปเถอะ" }
    ];
  }
  // 17. Fallbacks (randomized pools)
  else {
    const pool = [
      [
        { sender: 'yukihiro', text: "พวกเรากำลังเดินผ่านดงดอกไม้เวทมนตร์ล่ะ! สวยงามมากเลย มาโอะแอบเก็บดอกไม้ป่ามาทัดหูให้ฉันด้วยล่ะ ฮ่าๆๆ" },
        { sender: 'mao', text: "มันช่างเข้ากับรอยยิ้มของท่านยูคิฮิโระอย่างหาที่เปรียบไม่ได้ครับ ดอกไม้นี้ยอมบานก็เพื่อต้อนรับท่าน" },
        { sender: 'kiryu', text: "โอเค... ฉันจะเดินแยกไปอีกทางนะ ไม่อยากเป็นก้างขวางคอของพวกแกแล้ว ยัยชิปเปอร์มาเดินฝั่งนี้กับฉันเลยไป๊!" }
      ],
      [
        { sender: 'kiryu', text: "นี่ ถามจริง โลกมนุษย์ที่พวกแกจากมาเนี่ย มันสงบสุขกว่าที่นี่จริงดิ? ฉันอยากกลับบ้านไปเล่นเกม เปิดแอร์ฉ่ำๆ นอนดูทีวีแล้วเนี่ย..." },
        { sender: 'yukihiro', text: "สงบสุขสิ! มีร้านสะดวกซื้อเปิด 24 ชั่วโมง มีตู้กดน้ำหยอดเหรียญด้วย ไว้เสร็จธุระแล้วเราจะพาทุกคนไปเที่ยวญี่ปุ่นกันนะ!" },
        { sender: 'mao', text: "ตราบใดที่มีท่านยูคิฮิโระอยู่ด้วย ไม่ว่าจะเป็นโลกไหนก็น่าอยู่ครับ กระผมจะคอยตามไปถือร่มให้ท่านยูคิฮิโระในโลกโน้นเองครับ" }
      ],
      [
        { sender: 'yukihiro', text: "นี่ๆ แชทกลุ่มนี้คุยสนุกจังเลย! คุณชิปเปอร์มีมุกตลกอะไรเด็ดๆ จากโลกมนุษย์มาเล่าให้ฟังอีกไหม! ฉันอยากฟังนะ!" },
        { sender: 'mao', text: "กระผมได้ชงน้ำชาเตรียมไว้รอฟังเรื่องเล่าที่น่ารื่นรมย์จากคุณชิปเปอร์แล้วครับ" },
        { sender: 'kiryu', text: "ระวังเถอะ ยัยชิปเปอร์นี่มีแต่มุกชงให้พวกแกจับมือสบตากันนั่นแหละ... ฉันรู้ทันหรอก อย่าไปหลงกลยัยนี่นะยูคิฮิโระ!" }
      ]
    ];
    const idx = Math.floor(Math.random() * pool.length);
    replies = pool[idx];
  }
  
  let responseDelay = 0;
  replies.forEach((msg, idx) => {
    responseDelay += 1000 + Math.random() * 800;
    setTimeout(() => {
      showTypingIndicator(msg.sender);
      setTimeout(() => {
        hideTypingIndicator();
        
        if (msg.sender === 'kiryu' && (msg.text.includes('โวย') || msg.text.includes('โว้ย') || msg.text.includes('หยุด') || msg.text.includes('ฟะ') || msg.text.includes('เฟ้ย') || msg.text.includes('บ่น') || msg.text.includes('แกง') || msg.text.includes('เฮ้ย'))) {
          shakeScreen();
        }
        if (msg.sender === 'mao' && (msg.text.includes('รัก') || msg.text.includes('รอยยิ้ม') || msg.text.includes('ปกป้อง') || msg.text.includes('เคียงข้าง') || msg.text.includes('อวย') || msg.text.includes('วาสนา') || msg.text.includes('ภักดี'))) {
          updateYaoiGauge(5);
          triggerHeartEffect();
          playSound('heart');
        }
        
        appendMessage(msg.sender, msg.text);
        highlightActiveSpeaker(msg.sender);
      }, 800);
    }, responseDelay);
  });
  
  setTimeout(() => {
    state.aiHistory.push({ role: 'model', parts: [{ text: JSON.stringify(replies) }] });
  }, responseDelay + 1000);
}

function handleEnterKey(event) {
  if (event.key === 'Enter') {
    sendCustomMessage();
  }
}

async function sendCustomMessage() {
  const inputEl = document.getElementById('ai-input-message');
  const userText = inputEl.value.trim();
  if (!userText) return;
  
  // Clear input
  inputEl.value = '';
  playSound('send');
  
  // Append user message
  appendMessage('player', userText);
  
  // If API Key is missing, run the local smart mock chatbot
  if (!state.aiConfig.apiKey) {
    handleMockAIChat(userText);
    return;
  }
  
  // Call Gemini API
  try {
    showSearchIndicator(true, "ปาร์ตี้ผู้กล้ากำลังวิเคราะห์ข้อความของคุณ...");
    
    // Add user message to history
    state.aiHistory.push({ role: 'user', parts: [{ text: userText }] });
    
    // Build API payload
    const systemPrompt = `คุณคือระบบจำลองห้องแชท (Chat Room Simulator) ของเกมแนวเดินทางแฟนตาซีจากนิยาย "พ่อบ้านจอมมาร"
ในแชทนี้มีตัวละคร 3 ตัวที่กำลังตอบโต้กับผู้ใช้ (ผู้ใช้คือ 'player' หรือ 'สาววายชิปเปอร์'):
1. ยูคิฮิโระ (yukihiro): ผู้กล้าที่หล่อแต่นิสัยเป็นมิตร คึกคัก ร่าเริง ซื่อบื้อเรื่องความรัก ชอบทำอะไรชวนใจสั่นโดยไม่รู้ตัว พูดคุยเป็นกันเอง
2. มาโอะ (mao): อดีตจอมมารที่ยอมจำนนมาเป็นพ่อบ้านของยูคิฮิโระ เนี้ยบ สุภาพมาก หวงยูคิฮิโระสุดชีวิต ยอมทำทุกอย่างเพื่อยูคิฮิโระ คุยหวานเลี่ยนกับยูคิฮิโระตลอด ใช้คำว่า "กระผม" "ท่านยูคิฮิโระ" "ครับ" เสมอ
3. คิริว (kiryu): จอมมารมือใหม่ (คนธรรมดาที่โชคร้ายถูกสิง) ขี้บ่น อารมณ์เสีย เหนื่อยหน่าย ทำหน้าที่เป็น Straight-man ตบมุก มีนิสัยทันสมัยแบบคนยุคปัจจุบัน มักจะบ่นเรื่องความรักที่เลี่ยนเกินไปของสองคนนั้น และโอดครวญว่าอยากกลับบ้าน

เมื่อผู้ใช้ส่งข้อความ ให้คุณสร้างคำตอบจำลองจากตัวละคร 1-3 ตัวโต้ตอบกันเองและตอบผู้ใช้ในรูปแบบ JSON Array เท่านั้น! ห้ามส่งข้อความอธิบายใดๆ นอกเหนือจาก JSON
ตัวอย่างผลลัพธ์:
[
  {"sender": "yukihiro", "text": "ข้อความของยูคิฮิโระ"},
  {"sender": "mao", "text": "ข้อความของมาโอะที่แซวหรือเสิร์ฟชารวมถึงจีบยูคิฮิโระ"},
  {"sender": "kiryu", "text": "ข้อความของคิริวตบมุกเหนื่อยใจ"}
]

กฎที่สำคัญ:
- ตัวละครสามารถเข้าใจและใช้มุกตลกปัจจุบัน มุกอนิเมะ มุกวาย หรือเรื่องทันโลกได้เป็นอย่างดี!
- ยูคิฮิโระและมาโอะต้องจีบและเต๊าะกันเองเป็นระยะให้สาววายกรี๊ดฟิน
- คิริวจะเบรกความเลี่ยนเสมอ
- หากผู้ใช้ถามเรื่องที่คุณไม่รู้ หรือถามหาข้อมูลข่าวสารในโลกมนุษย์ภายนอก ให้ใช้เครื่องมือ Google Search ค้นหาข้อมูลมาตอบโดยให้ตัวละครนำมาถกเถียงและตอบในแชท เช่น มาโอะเสิร์ชกูเกิลหาข้อมูลเพื่อเอาใจยูคิฮิโระ หรือคิริวเช็คเน็ตเพื่อตบมุก
- ต้องตอบกลับมาเป็น JSON Array เท่านั้น ห้ามส่ง Markdown block ครอบด้วย \`\`\`json ยกเว้นว่าจำเป็นจริงๆ แต่ดีที่สุดคือส่ง JSON ดิบ หรือลอกออกแล้วมา parse ได้`;

    const apiEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/${state.aiConfig.model}:generateContent?key=${state.aiConfig.apiKey}`;
    
    const generationConfig = {};
    if (!state.aiConfig.googleSearch) {
      generationConfig.responseMimeType = "application/json";
    }

    const requestBody = {
      contents: state.aiHistory,
      systemInstruction: {
        parts: [{ text: systemPrompt }]
      },
      generationConfig: generationConfig
    };
    
    // Add Google Search grounding if enabled
    if (state.aiConfig.googleSearch) {
      requestBody.tools = [{ googleSearch: {} }];
      showSearchIndicator(true, "มาโอะและคิริวกำลังค้นหาข้อมูลภายนอกเพื่อตอบแชท...");
    }

    const response = await fetch(apiEndpoint, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    });
    
    if (!response.ok) {
      let errorMsg = `HTTP Error: ${response.status}`;
      try {
        const errJson = await response.json();
        if (errJson && errJson.error && errJson.error.message) {
          errorMsg = `${response.status} - ${errJson.error.message}`;
        }
      } catch (e) {}
      throw new Error(errorMsg);
    }
    
    const data = await response.json();
    showSearchIndicator(false);
    
    const responseText = data.candidates[0].content.parts[0].text;
    console.log("Raw LLM Response:", responseText);
    
    // Attempt to parse JSON response
    let parsedMessages = [];
    try {
      // Strip markdown code blocks if the model wrapped it
      let cleanJSON = responseText.trim();
      if (cleanJSON.startsWith('```')) {
        cleanJSON = cleanJSON.replace(/^```json/, '').replace(/```$/, '').trim();
      }
      parsedMessages = JSON.parse(cleanJSON);
    } catch (parseErr) {
      console.error("Failed to parse JSON", parseErr);
      // Fallback: build an array from raw text
      parsedMessages = [
        { sender: 'kiryu', text: "เฮ้อ... ระบบเวทมนตร์ส่งสัญญาณขัดข้องน่ะ (หัวเราะแห้ง) ลองเช็คพลังสมาธิใหม่ทีสิ" },
        { sender: 'mao', text: "กระผมกราบขออภัยในความไม่สะดวกครับ ดูเหมือนมิติแชทบิดเบี้ยวชั่วขณะ" }
      ];
    }
    
    // If the model responded successfully, add to history
    state.aiHistory.push({ role: 'model', parts: [{ text: responseText }] });
    
    // Display character responses one by one
    let responseDelay = 0;
    parsedMessages.forEach((msg, idx) => {
      responseDelay += 1000 + Math.random() * 800;
      setTimeout(() => {
        showTypingIndicator(msg.sender);
        setTimeout(() => {
          hideTypingIndicator();
          
          if (msg.sender === 'kiryu' && (msg.text.includes('โวย') || msg.text.includes('โว้ย') || msg.text.includes('หยุด') || msg.text.includes('ฟะ'))) {
            shakeScreen();
          }
          if (msg.sender === 'mao' && (msg.text.includes('ใจสั่น') || msg.text.includes('ยูคิฮิโระ') || msg.text.includes('รัก') || msg.text.includes('รักครับ'))) {
            updateYaoiGauge(5);
            triggerHeartEffect();
            playSound('heart');
          }
          
          appendMessage(msg.sender, msg.text);
          highlightActiveSpeaker(msg.sender);
        }, 800);
      }, responseDelay);
    });
    
  } catch (error) {
    console.error("Gemini API Error:", error);
    showSearchIndicator(false);
    appendSystemMessage(`⚠️ เกิดข้อผิดพลาดในการเชื่อมต่อเวทมนตร์ AI: ${error.message}<br><br>กรุณาตรวจสอบความถูกต้องของ API Key ในหน้าตั้งค่า หรือตรวจสอบความถูกต้องของการเชื่อมต่อเครือข่าย`);
  }
}

function showSearchIndicator(show, text = "") {
  const indicator = document.getElementById('search-indicator');
  const textEl = document.getElementById('search-text');
  
  if (show) {
    textEl.innerText = text;
    indicator.style.display = 'flex';
  } else {
    indicator.style.display = 'none';
  }
}

// --- Sticker System Implementation ---
function toggleStickerPopup() {
  const popup = document.getElementById('sticker-popup');
  if (popup.style.display === 'none') {
    popup.style.display = 'block';
  } else {
    popup.style.display = 'none';
  }
}

// Close sticker popup if clicked outside
document.addEventListener('click', (event) => {
  const popup = document.getElementById('sticker-popup');
  const btn = document.getElementById('btn-stickers');
  if (popup && btn && !popup.contains(event.target) && !btn.contains(event.target)) {
    popup.style.display = 'none';
  }
});

function appendStickerMessage(sender, emoji, stickerText) {
  const chatContainer = document.getElementById('chat-messages');
  const messageDiv = document.createElement('div');
  messageDiv.className = `message ${sender} sticker-msg`;
  
  const char = CHARACTERS[sender];
  const avatarHTML = char.avatar ? `<img src="${char.avatar}" class="msg-avatar">` : '';
  
  messageDiv.innerHTML = `
    ${avatarHTML}
    <div class="msg-bubble-wrapper">
      <span class="msg-sender">${char.name}</span>
      <div class="msg-bubble">
        <div class="sticker-bubble-card ${sender}">
          <span class="sticker-bubble-emoji">${emoji}</span>
          <span class="sticker-bubble-txt">${stickerText}</span>
        </div>
      </div>
    </div>
  `;
  chatContainer.appendChild(messageDiv);
  chatContainer.scrollTop = chatContainer.scrollHeight;
  
  if (sender !== 'player') {
    playSound('receive');
  }
}

function sendSticker(characterId) {
  toggleStickerPopup();
  playSound('send');
  
  // Sticker details mapping
  const stickers = {
    yukihiro: { emoji: '👦✨', text: 'ลุยเลย! 👍' },
    mao: { emoji: '🤵🍵', text: 'รับชาไหมครับ 🍵' },
    kiryu: { emoji: '🙇‍♂️💨', text: 'เหนื่อยใจ... 😫' },
    player: { emoji: '😍💖', text: 'ฟินไม่ไหว! 💖' }
  };
  
  const sticker = stickers[characterId];
  appendStickerMessage('player', sticker.emoji, sticker.text);
  
  // Log in history
  state.aiHistory.push({ role: 'user', parts: [{ text: `[ส่งสติกเกอร์: ${sticker.text}]` }] });
  
  // If API Key is present, we let Gemini API answer
  if (state.aiConfig.apiKey) {
    sendCustomMessageStickerResponse(`[ผู้ใช้ส่งสติกเกอร์: ${sticker.text}]`);
    return;
  }
  
  // Offline mock reaction to sticker
  let replies = [];
  if (characterId === 'yukihiro') {
    replies = [
      { sender: 'mao', text: "ท่านยูคิฮิโระส่งสติกเกอร์นี้ออกมาได้น่ารักและเปล่งประกายวิเศษที่สุดเลยครับ! กระผมขอเซฟเก็บไว้จ้องมองเป็นกำลังใจในเวลาทำอาหารนะครับ!" },
      { sender: 'kiryu', text: "เฮ้ย! สติกเกอร์ผู้กล้ามีประกายวิ้งๆ ข้างหลังเนี่ยนะ? หลงตัวเองชะมัดเลยยูคิฮิโระ!" },
      { sender: 'yukihiro', text: "ฮ่าๆๆ ก็มันเท่ดีออกนี่นาคิริว! สติกเกอร์ผู้กล้าสุดแกร่งไงล่ะ!" }
    ];
  } else if (characterId === 'mao') {
    replies = [
      { sender: 'yukihiro', text: "โอ้ว! สติกเกอร์มาโอะรูปชงชานี่นา! เห็นแล้วก็กระหายขึ้นมาทันทีเลย ชงชารอยบอสแช่เย็นให้แก้วสิมาโอะ!" },
      { sender: 'mao', text: "น้อมรับบัญชาครับท่านยูคิฮิโระ ชาแช่เย็นสูตรพิเศษเสร็จพร้อมเสิร์ฟให้ท่านภายในสามวินาทีครับครับ!" },
      { sender: 'kiryu', text: "บริการรวดเร็วปานลมกรดอีกแล้ว... ฉันล่ะอิจฉาคนมีคนคอยประคบประหงมอย่างแกจริงๆ เล้ย" }
    ];
  } else if (characterId === 'kiryu') {
    replies = [
      { sender: 'kiryu', text: "เฮ้ยยยย! ใครเป็นคนทำสติกเกอร์ถอนหายใจหน้าตาอมทุกข์รูปนี้ของฉันออกมาฟะ! ลิขสิทธิ์ความขี้เกียจของฉันนะเฟ้ย!" },
      { sender: 'yukihiro', text: "ฮ่าๆๆๆ สติกเกอร์นี้เป๊ะมากเลยคิริว! หน้าเหมือนแกตอนโอดครวญว่าอยากกลับบ้านไปเล่นเกมสุดๆ!" },
      { sender: 'mao', text: "กระผมคิดว่าเป็นสติกเกอร์ที่สะท้อนตัวตนอันน่าเหนื่อยใจของคิริวได้ดีมากครับ" }
    ];
  } else if (characterId === 'player') {
    replies = [
      { sender: 'yukihiro', text: "โอ้! สติกเกอร์หัวใจดวงเบ้อเริ่มเลย! ขอบใจนะคุณชิปเปอร์!" },
      { sender: 'mao', text: "กระผมขอส่งต่อหัวใจและความภักดีของสติกเกอร์นี้ มอบถวายแด่ท่านยูคิฮิโระแต่เพียงผู้เดียวครับ..." },
      { sender: 'kiryu', text: "เนี่ย! ดูพวกมันสิ! ขนาดสติกเกอร์รูปหัวใจของคนอื่น มันยังวกกลับมาแย่งส่งจีบกันเองได้อีกนะ! เกรงใจสติกเกอร์และคนโสดอย่างฉันบ้างเถอะ!" }
    ];
  }
  
  // Show replies
  let responseDelay = 0;
  replies.forEach((msg, idx) => {
    responseDelay += 1000 + Math.random() * 800;
    setTimeout(() => {
      showTypingIndicator(msg.sender);
      setTimeout(() => {
        hideTypingIndicator();
        if (msg.sender === 'kiryu' && (msg.text.includes('โวย') || msg.text.includes('โว้ย') || msg.text.includes('เฟ้ย') || msg.text.includes('เฮ้ย') || msg.text.includes('แกง'))) {
          shakeScreen();
        }
        if (msg.sender === 'mao' && (msg.text.includes('รัก') || msg.text.includes('น่ารัก') || msg.text.includes('อวย') || msg.text.includes('ภักดี') || msg.text.includes('หัวใจ'))) {
          updateYaoiGauge(5);
          triggerHeartEffect();
          playSound('heart');
        }
        appendMessage(msg.sender, msg.text);
        highlightActiveSpeaker(msg.sender);
      }, 800);
    }, responseDelay);
  });
  
  setTimeout(() => {
    state.aiHistory.push({ role: 'model', parts: [{ text: JSON.stringify(replies) }] });
  }, responseDelay + 1000);
}

async function sendCustomMessageStickerResponse(stickerDesc) {
  try {
    showSearchIndicator(true, "ตัวละครกำลังโชว์ความตื่นเต้นและวิเคราะห์สติกเกอร์ของคุณ...");
    
    const systemPrompt = `คุณคือระบบจำลองห้องแชท (Chat Room Simulator) ของเกมแนวเดินทางแฟนตาซีจากนิยาย "พ่อบ้านจอมมาร"
ในแชทนี้มีตัวละคร 3 ตัว ยูคิฮิโระ (yukihiro - ผู้กล้าซื่อบื้อ), มาโอะ (mao - พ่อบ้านคลั่งรัก), และ คิริว (kiryu - จอมมารขี้เหนื่อย)
เมื่อผู้ใช้ส่งสติกเกอร์ (จะปรากฏในประวัติแชทเป็น "[ส่งสติกเกอร์: ...]") ให้ตัวละครตอบโต้แสดงความรู้สึกต่อสติกเกอร์รูปนั้นในรูป JSON Array
ตัวอย่าง:
[
  {"sender": "yukihiro", "text": "ความรู้สึกต่อสติกเกอร์"},
  {"sender": "mao", "text": "หยอดคำหวานอิงจากสติกเกอร์"},
  {"sender": "kiryu", "text": "ตบมุกเหนื่อยหน่าย"}
]`;

    const apiEndpoint = `https://generativelanguage.googleapis.com/v1beta/models/${state.aiConfig.model}:generateContent?key=${state.aiConfig.apiKey}`;
    
    const requestBody = {
      contents: state.aiHistory,
      systemInstruction: {
        parts: [{ text: systemPrompt }]
      },
      generationConfig: {
        responseMimeType: "application/json"
      }
    };

    const response = await fetch(apiEndpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(requestBody)
    });
    
    if (!response.ok) {
      let errorMsg = `HTTP Error: ${response.status}`;
      try {
        const errJson = await response.json();
        if (errJson && errJson.error && errJson.error.message) {
          errorMsg = `${response.status} - ${errJson.error.message}`;
        }
      } catch (e) {}
      throw new Error(errorMsg);
    }
    const data = await response.json();
    showSearchIndicator(false);
    
    const responseText = data.candidates[0].content.parts[0].text;
    let cleanJSON = responseText.trim();
    if (cleanJSON.startsWith('```')) {
      cleanJSON = cleanJSON.replace(/^```json/, '').replace(/```$/, '').trim();
    }
    const parsedMessages = JSON.parse(cleanJSON);
    
    state.aiHistory.push({ role: 'model', parts: [{ text: responseText }] });
    
    let responseDelay = 0;
    parsedMessages.forEach((msg) => {
      responseDelay += 1000 + Math.random() * 800;
      setTimeout(() => {
        showTypingIndicator(msg.sender);
        setTimeout(() => {
          hideTypingIndicator();
          if (msg.sender === 'kiryu' && (msg.text.includes('โวย') || msg.text.includes('โว้ย') || msg.text.includes('หยุด') || msg.text.includes('ฟะ'))) {
            shakeScreen();
          }
          if (msg.sender === 'mao' && (msg.text.includes('ใจสั่น') || msg.text.includes('รัก') || msg.text.includes('น่ารัก'))) {
            updateYaoiGauge(5);
            triggerHeartEffect();
            playSound('heart');
          }
          appendMessage(msg.sender, msg.text);
          highlightActiveSpeaker(msg.sender);
        }, 800);
      }, responseDelay);
    });
  } catch (err) {
    showSearchIndicator(false);
    console.error(err);
    appendSystemMessage(`⚠️ เกิดข้อผิดพลาดจากเวทมนตร์สติกเกอร์ AI: ${err.message}`);
  }
}
