// Runs entirely in the visitor's browser. A meal photo is never sent to a server.
let classifierPromise;

const names = {
  apple_pie:'苹果派',baby_back_ribs:'烤排骨',baklava:'果仁蜜饼',beef_carpaccio:'生牛肉薄片',
  beef_tartare:'鞑靼牛肉',beet_salad:'甜菜沙拉',beignets:'法式炸面包',bibimbap:'韩式拌饭',
  bread_pudding:'面包布丁',breakfast_burrito:'早餐卷饼',bruschetta:'意式烤面包',
  caesar_salad:'凯撒沙拉',cannoli:'意式奶油卷',caprese_salad:'番茄芝士沙拉',
  carrot_cake:'胡萝卜蛋糕',ceviche:'酸橘汁腌鱼',cheesecake:'芝士蛋糕',cheese_plate:'奶酪拼盘',
  chicken_curry:'咖喱鸡',chicken_quesadilla:'鸡肉芝士薄饼',chicken_wings:'鸡翅',
  chocolate_cake:'巧克力蛋糕',chocolate_mousse:'巧克力慕斯',churros:'吉事果',
  clam_chowder:'蛤蜊浓汤',club_sandwich:'总汇三明治',crab_cakes:'蟹饼',
  creme_brulee:'焦糖布丁',croque_madame:'法式火腿芝士蛋三明治',cup_cakes:'纸杯蛋糕',
  deviled_eggs:'魔鬼蛋',donuts:'甜甜圈',dumplings:'饺子',edamame:'毛豆',
  eggs_benedict:'班尼迪克蛋',escargots:'法式蜗牛',falafel:'炸鹰嘴豆丸子',
  filet_mignon:'菲力牛排',fish_and_chips:'炸鱼薯条',foie_gras:'鹅肝',
  french_fries:'薯条',french_onion_soup:'法式洋葱汤',french_toast:'法式吐司',
  fried_calamari:'炸鱿鱼',fried_rice:'炒饭',frozen_yogurt:'冻酸奶',garlic_bread:'蒜香面包',
  gnocchi:'意式土豆团子',greek_salad:'希腊沙拉',grilled_cheese_sandwich:'烤芝士三明治',
  grilled_salmon:'烤三文鱼',guacamole:'牛油果酱',gyoza:'日式煎饺',hamburger:'汉堡',
  hot_and_sour_soup:'酸辣汤',hot_dog:'热狗',huevos_rancheros:'墨西哥煎蛋',
  hummus:'鹰嘴豆泥',ice_cream:'冰淇淋',lasagna:'千层面',lobster_bisque:'龙虾浓汤',
  lobster_roll_sandwich:'龙虾卷',macaroni_and_cheese:'芝士通心粉',macarons:'马卡龙',
  miso_soup:'味噌汤',mussels:'贻贝',nachos:'玉米片',omelette:'煎蛋卷',
  onion_rings:'洋葱圈',oysters:'生蚝',pad_thai:'泰式炒河粉',paella:'西班牙海鲜饭',
  pancakes:'松饼',panna_cotta:'意式奶冻',peking_duck:'北京烤鸭',pho:'越南河粉',
  pizza:'披萨',pork_chop:'猪排',poutine:'肉汁奶酪薯条',prime_rib:'烤牛肋排',
  pulled_pork_sandwich:'手撕猪肉三明治',ramen:'拉面',ravioli:'意式馄饨',
  red_velvet_cake:'红丝绒蛋糕',risotto:'意式烩饭',samosa:'印度咖喱角',sashimi:'刺身',
  scallops:'扇贝',seaweed_salad:'海藻沙拉',shrimp_and_grits:'虾仁玉米粥',
  spaghetti_bolognese:'肉酱意面',spaghetti_carbonara:'奶油培根意面',spring_rolls:'春卷',
  steak:'牛排',strawberry_shortcake:'草莓奶油蛋糕',sushi:'寿司',tacos:'墨西哥玉米卷',
  takoyaki:'章鱼烧',tiramisu:'提拉米苏',tuna_tartare:'鞑靼金枪鱼',waffles:'华夫饼',
};

// These are broad dish estimates, not measured nutrition data. A photo cannot
// reveal weight, oil, ingredients, or whether several dishes share a plate.
const servingProfiles = {
  light: {grams:220,kcal:90}, soup: {grams:320,kcal:65},
  staple: {grams:280,kcal:180}, bread: {grams:180,kcal:255},
  meat: {grams:190,kcal:235}, seafood: {grams:190,kcal:170},
  fried: {grams:170,kcal:310}, sweet: {grams:120,kcal:330},
};
const dishGroups = {
  light:'beet_salad caprese_salad caesar_salad edamame greek_salad guacamole hummus seaweed_salad ceviche',
  soup:'clam_chowder french_onion_soup hot_and_sour_soup lobster_bisque miso_soup pho ramen',
  staple:'bibimbap chicken_curry fried_rice gnocchi lasagna macaroni_and_cheese pad_thai paella poutine ravioli risotto spaghetti_bolognese spaghetti_carbonara sushi',
  bread:'breakfast_burrito bruschetta club_sandwich croque_madame french_toast grilled_cheese_sandwich hamburger hot_dog huevos_rancheros lobster_roll_sandwich pancakes pizza pulled_pork_sandwich tacos waffles',
  meat:'baby_back_ribs beef_carpaccio beef_tartare chicken_quesadilla chicken_wings deviled_eggs filet_mignon foie_gras omelette peking_duck pork_chop prime_rib steak tuna_tartare',
  seafood:'fried_calamari grilled_salmon mussels oysters sashimi scallops shrimp_and_grits',
  fried:'beignets crab_cakes falafel fish_and_chips french_fries gyoza nachos onion_rings samosa spring_rolls takoyaki',
  sweet:'apple_pie baklava bread_pudding cannoli carrot_cake cheesecake chocolate_cake chocolate_mousse churros creme_brulee cup_cakes donuts frozen_yogurt ice_cream macarons panna_cotta red_velvet_cake strawberry_shortcake tiramisu',
};
const profileByLabel = Object.fromEntries(Object.entries(dishGroups).flatMap(([group, labels]) =>
  labels.split(' ').filter(Boolean).map(label => [label, servingProfiles[group]])));
const specialProfiles = {
  dumplings:{grams:200,kcal:220}, macaroni_and_cheese:{grams:230,kcal:220},
  samosa:{grams:160,kcal:290}, sushi:{grams:240,kcal:145},
  pho:{grams:420,kcal:95}, ramen:{grams:420,kcal:125},
  pizza:{grams:200,kcal:270}, peking_duck:{grams:160,kcal:300},
  fried_rice:{grams:280,kcal:180}, miso_soup:{grams:300,kcal:35},
  cheese_plate:{grams:80,kcal:350}, eggs_benedict:{grams:180,kcal:210},
  escargots:{grams:150,kcal:130}, garlic_bread:{grams:100,kcal:330},
  macarons:{grams:25,kcal:400}, ice_cream:{grams:100,kcal:210},
  frozen_yogurt:{grams:130,kcal:130}, panna_cotta:{grams:120,kcal:210},
  chocolate_mousse:{grams:110,kcal:230}, creme_brulee:{grams:120,kcal:240},
  tiramisu:{grams:120,kcal:280}, cheesecake:{grams:120,kcal:320},
  donuts:{grams:75,kcal:430}, cup_cakes:{grams:90,kcal:370},
  baklava:{grams:65,kcal:430}, churros:{grams:100,kcal:350},
  beignets:{grams:90,kcal:350}, waffles:{grams:130,kcal:290},
  pancakes:{grams:150,kcal:230}, apple_pie:{grams:120,kcal:240},
  strawberry_shortcake:{grams:120,kcal:250}, chocolate_cake:{grams:120,kcal:370},
  carrot_cake:{grams:120,kcal:350}, red_velvet_cake:{grams:120,kcal:350},
  bread_pudding:{grams:150,kcal:190}, cannoli:{grams:90,kcal:350},
};
function portionEstimate(label) {
  const {grams,kcal} = specialProfiles[label] || profileByLabel[label] || {grams:200,kcal:220};
  return {grams,kcalPer100:kcal,estimatedKcal:Math.round(grams*kcal/100)};
}

async function getClassifier() {
  if (!classifierPromise) classifierPromise = (async () => {
    const { AutoImageProcessor, AutoModelForImageClassification, RawImage, env } = await import('https://cdn.jsdelivr.net/npm/@huggingface/transformers@4.3.2');
    env.allowLocalModels = false;
    env.useBrowserCache = true;
    const modelId = 'onnx-community/swin-finetuned-food101-ONNX';
    const [processor, model] = await Promise.all([
      AutoImageProcessor.from_pretrained(modelId),
      AutoModelForImageClassification.from_pretrained(modelId, {dtype:'q4',device:'wasm'}),
    ]);
    return {processor, model, RawImage};
  })().catch(error => { classifierPromise = undefined; throw error; });
  return classifierPromise;
}

export async function recognizeMeal(dataUrl) {
  if (!dataUrl.startsWith('data:image/jpeg;base64,') || dataUrl.length > 900000) {
    throw new Error('照片格式或大小不适合识别');
  }
  const {processor, model, RawImage} = await getClassifier();
  const image = await (await fetch(dataUrl)).blob();
  const inputs = await processor(await RawImage.read(image));
  const {logits} = await model(inputs);
  const scores = Array.from(logits.data, Number);
  const max = Math.max(...scores);
  const exps = scores.map(x => Math.exp(x-max));
  const denominator = exps.reduce((sum,x) => sum+x,0);
  return scores.map((_,i) => ({label:model.config.id2label[i],score:exps[i]/denominator}))
    .sort((a,b) => b.score-a.score).slice(0,3).map(x => ({
    name: names[x.label] || x.label.replaceAll('_', ' '),
    score: x.score,
    ...portionEstimate(x.label),
  }));
}
