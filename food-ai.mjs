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
  }));
}
