/**
 * Works out what a dish is made of from its Georgian name and description, so that the
 * dish window only ever shows what the menu itself says. Guests read these labels as fact:
 * never add an ingredient here because a recipe usually has it.
 *
 * @typedef {Object} Ingredient
 * @property {string} key    also picks the 3D model, see src/three/ingredientModels.js
 * @property {import("../../shared/menuTransform.js").LocalizedText} name
 */

const NAMES = {
  knuckle: ["ღორის კანჭი", "Pork knuckle", "Свиная рулька"],
  porkRibs: ["ღორის ნეკნი", "Pork ribs", "Свиные рёбрышки"],
  vealRibs: ["ხბოს ნეკნი", "Veal ribs", "Телячьи рёбрышки"],
  smokedRibs: ["შებოლილი ნეკნი", "Smoked ribs", "Копчёные рёбрышки"],
  ribs: ["ნეკნი", "Ribs", "Рёбрышки"],
  porkSkewer: ["ღორის მწვადი", "Pork mtsvadi", "Шашлык из свинины"],
  chickenSkewer: ["ქათმის მწვადი", "Chicken mtsvadi", "Шашлык из курицы"],
  loin: ["კარეიკა", "Pork loin", "Корейка"],
  kebab: ["ქაბაბი", "Kebab", "Кебаб"],
  kupati: ["კუპატი", "Kupati", "Купаты"],
  abkhazura: ["აფხაზურა", "Abkhazura", "Абхазура"],
  quail: ["მწყერი", "Quail", "Перепёлка"],
  wings: ["ქათმის ფრთები", "Chicken wings", "Куриные крылышки"],
  giblets: ["ქათმის გულ-ღვიძლი", "Chicken hearts and liver", "Куриные сердечки и печень"],
  liver: ["ღორის ჯიგარი", "Pork liver", "Свиная печень"],
  caul: ["ბადექონი", "Caul fat", "Жировая сетка"],
  chicken: ["ქათამი", "Chicken", "Курица"],
  youngChicken: ["წიწილა", "Young chicken", "Цыплёнок"],
  tabaka: ["ტაბაკა", "Chicken tabaka", "Цыплёнок табака"],
  pork: ["ღორის ხორცი", "Pork", "Свинина"],
  veal: ["ხბოს ხორცი", "Veal", "Телятина"],
  beef: ["საქონლის ხორცი", "Beef", "Говядина"],
  trout: ["კალმახი", "Trout", "Форель"],
  sausage: ["სოსისი", "Sausages", "Сосиски"],
  ham: ["ლორი", "Ham", "Ветчина"],
  pepperoni: ["პეპერონი", "Pepperoni", "Пепперони"],
  sujuk: ["სუჯუხი", "Sujuk", "Суджук"],
  basturma: ["ბასტურმა", "Basturma", "Бастурма"],
  salami: ["ძეხვი", "Sausage", "Колбаса"],
  croquettes: ["კროკეტი სულგუნით", "Sulguni croquettes", "Крокеты с сулугуни"],
  wedges: ["მექსიკური კარტოფილი", "Mexican-style potatoes", "Картофель по-мексикански"],
  fries: ["კარტოფილი ფრი", "French fries", "Картофель фри"],
  potato: ["კარტოფილი", "Potatoes", "Картофель"],
  onionRings: ["ხახვის რგოლები", "Onion rings", "Луковые кольца"],
  onion: ["ხახვი", "Onion", "Лук"],
  garlic: ["ნიორი", "Garlic", "Чеснок"],
  tomato: ["პომიდორი", "Tomato", "Помидоры"],
  cucumber: ["კიტრი", "Cucumber", "Огурцы"],
  pepper: ["ბულგარული წიწაკა", "Bell pepper", "Болгарский перец"],
  mushroom: ["სოკო", "Mushrooms", "Грибы"],
  carrot: ["სტაფილო", "Carrot", "Морковь"],
  eggplant: ["ბადრიჯანი", "Aubergine", "Баклажан"],
  vegetables: ["ბოსტნეული", "Vegetables", "Овощи"],
  pickles: ["მჟავის ასორტი", "Assorted pickles", "Ассорти солений"],
  arugula: ["რუკოლა", "Arugula", "Руккола"],
  lettuce: ["სალათის ფოთოლი", "Lettuce", "Салат латук"],
  herbs: ["მწვანილი", "Fresh herbs", "Зелень"],
  beans: ["ლობიო", "Beans", "Фасоль"],
  walnut: ["ნიგოზი", "Walnuts", "Грецкие орехи"],
  sesame: ["სეზამის მარცვლები", "Sesame seeds", "Кунжут"],
  pomegranate: ["ბროწეული", "Pomegranate", "Гранат"],
  lemon: ["ლიმონი", "Lemon", "Лимон"],
  egg: ["კვერცხი", "Egg", "Яйцо"],
  sulguni: ["სულგუნი", "Sulguni cheese", "Сулугуни"],
  parmesan: ["პარმეზანი", "Parmesan", "Пармезан"],
  mozzarella: ["მოცარელა", "Mozzarella", "Моцарелла"],
  cheese: ["ყველი", "Cheese", "Сыр"],
  dough: ["ცომი", "Dough", "Тесто"],
  mchadi: ["მჭადი", "Mchadi cornbread", "Мчади"],
  croutons: ["კრუტონები", "Croutons", "Крутоны"],
  bbq: ["ბარბექიუ სოუსი", "BBQ sauce", "Соус барбекю"],
  mexicanSauce: ["მექსიკური სოუსი", "Mexican sauce", "Мексиканский соус"],
  tkemali: ["ტყემალი", "Tkemali", "Ткемали"],
  adjika: ["მეგრული აჯიკა", "Megrelian ajika", "Мегрельская аджика"],
  mustard: ["მდოგვი", "Mustard", "Горчица"],
  mayonnaise: ["მაიონეზი", "Mayonnaise", "Майонез"],
  shkmeruli: ["შქმერულის სოუსი", "Shkmeruli sauce", "Соус шкмерули"],
  caesar: ["ცეზარის დრესინგი", "Caesar dressing", "Соус цезарь"],
  pizzaSauce: ["პიცის სოუსი", "Pizza sauce", "Соус для пиццы"],
  pomegranateSauce: ["ბროწეულის სოუსი", "Pomegranate sauce", "Гранатовый соус"],
  sauces: ["სოუსები", "Sauces", "Соусы"],
  oil: ["კახური ზეთი", "Kakhetian oil", "Кахетинское масло"],
};

// Word stems, because Georgian declines them. Order matters: a match is taken out of the
// text, so the specific phrase has to come before the word it contains.
const RULES = [
  [/უმწვანილო\S*/, []], // "without herbs"
  [/კროკეტ\S*(\s+სულგუნ\S*)?/, ["croquettes"], /კარტოფილის\s+$/],
  [/მექსიკურ\S*\s+კარტოფილ\S*/, ["wedges"]],
  [/კარტოფილ\S*\s+ფრი(?!\S)|(?<!\S)ფრის(?!\S)/, ["fries"]],
  [/ხახვის\s+რგოლ\S*/, ["onionRings"]],
  [/ბარბექიუ\S*(\s+სოუს\S*)?/, ["bbq"]],
  [/მექსიკურ\S*\s+სოუს\S*/, ["mexicanSauce"]],
  [/ბროწეულის\s+სოუს\S*/, ["pomegranateSauce"]],
  [/ცეზარის\s+(დრესინგ|სოუს)\S*/, ["caesar"]],
  [/პიცის\s+(დრესინგ|სოუს)\S*/, ["pizzaSauce"]],
  [/(მეგრულ\S*\s+)?აჯიკ\S*/, ["adjika"]],
  [/შქმერულ\S*(\s+(წვნ|სოუს)\S*)?/, ["shkmeruli"]],
  [/ტყემალ\S*/, ["tkemali"]],
  [/მდოგვ\S*/, ["mustard"]],
  [/მაიონეზ\S*/, ["mayonnaise"]],
  [/კახურ\S*\s+ზეთ\S*/, ["oil"]],
  [/სოუს\S*/, ["sauces"]],
  [/ხაჭაპურ\S*/, ["dough", "cheese"]],
  [/ლობიან\S*/, ["dough", "beans"]],
  [/ხინკალ\S*|პილმენ\S*|პიცა(?!\S)/, ["dough"]],
  [/ღორის\s+ჯიგარ\S*/, ["liver"]],
  [/ბადექონ\S*/, ["caul"]],
  [/გულ-?ღვიძლ\S*/, ["giblets"], /ქათმის\s+$/],
  [/ქათმის\s+ფრთ\S*/, ["wings"]],
  [/ქათმის\s+(ფილეს\s+)?მწვად\S*/, ["chickenSkewer"]],
  [/ღორის\s+მწვად\S*/, ["porkSkewer"]],
  [/კანჭ\S*/, ["knuckle"], /ღორის\s+$/],
  [/კარეიკ\S*/, ["loin"], /ღორის\s+$/],
  [/ღორის\s+ნეკნ\S*/, ["porkRibs"]],
  [/ხბოს\s+ნეკნ\S*/, ["vealRibs"]],
  [/შებოლილ\S*\s+ნეკნ\S*/, ["smokedRibs"]],
  [/ნეკნ\S*/, ["ribs"]],
  [/ღორის\s+ხორც\S*/, ["pork"]],
  [/ხბოს(\s+ხორც\S*)?/, ["veal"]],
  [/საქონლის\s+ხორც\S*/, ["beef"]],
  [/ქაბაბ\S*/, ["kebab"]],
  [/კუპატ\S*/, ["kupati"]],
  [/აფხაზურ\S*/, ["abkhazura"]],
  [/მწყერ\S*/, ["quail"]],
  [/ტაბაკ\S*/, ["tabaka"]],
  [/წიწილ\S*/, ["youngChicken"]],
  [/ქათ[ა]?მ\S*(\s+ხორც\S*)?/, ["chicken"]],
  [/კალმახ\S*/, ["trout"]],
  [/სოსის\S*/, ["sausage"]],
  [/(?<!\S)ლორ[ის]\S*(\s+მანდოლინა)?/, ["ham"]],
  [/პეპერონ\S*/, ["pepperoni"]],
  [/სუჯუხ\S*/, ["sujuk"]],
  [/ბასტურმ\S*/, ["basturma"]],
  [/ძეხვ\S*/, ["salami"]],
  [/კარტოფილ\S*/, ["potato"]],
  [/ხახვ\S*/, ["onion"]],
  [/ნივრ\S*|ნიორ\S*/, ["garlic"]],
  [/პომიდვრის\s+საწებელ\S*/, []],
  [/პომიდ[ოვ]რ\S*/, ["tomato"]],
  [/კიტრ\S*/, ["cucumber"]],
  [/ბულგარულ\S*(\s+(წითელ|მწვანე|და|წიწაკ)\S*)*/, ["pepper"]],
  [/(ქამა\s+)?სოკო\S*/, ["mushroom"]],
  [/სტაფილო\S*/, ["carrot"]],
  [/ბადრიჯ\S*/, ["eggplant"]],
  [/ბოსტნეულ\S*/, ["vegetables"]],
  [/(მჟავ|მწნილ)\S*/, ["pickles"]],
  [/რუკოლ\S*/, ["arugula"]],
  [/სალათის\s+ფოთ\S*/, ["lettuce"]],
  [/მწვანილ\S*/, ["herbs"]],
  [/ლობიო\S*/, ["beans"]],
  [/ნიგვზ\S*|ნიგოზ\S*/, ["walnut"]],
  [/სეზამ\S*/, ["sesame"]],
  [/ბროწეულ\S*/, ["pomegranate"]],
  [/ლიმონ(?!ათ)\S*/, ["lemon"]],
  [/კვერცხ\S*/, ["egg"]],
  [/სულგუნ\S*/, ["sulguni"]],
  [/პარმეზან\S*/, ["parmesan"]],
  [/მოცარელ\S*/, ["mozzarella"]],
  [/ყველ(?!ა)\S*/, ["cheese"]],
  [/მჭად\S*/, ["mchadi"]],
  [/კრუტონ\S*/, ["croutons"]],
];

/** Replaces every known phrase in `text` with spaces and reports what was found where. */
function scan(text) {
  let rest = text;
  const found = [];
  for (const [pattern, keys, prefix] of RULES) {
    for (;;) {
      const match = pattern.exec(rest);
      if (!match) break;
      // An optional qualifier in front, e.g. "ღორის კანჭი", belongs to the same ingredient.
      const lead = prefix ? prefix.exec(rest.slice(0, match.index))?.[0].length ?? 0 : 0;
      const at = match.index - lead;
      const length = match[0].length + lead;
      keys.forEach((key, i) => found.push({ key, at: at + i / 10 }));
      rest = rest.slice(0, at) + " ".repeat(length) + rest.slice(at + length);
    }
  }
  return { found, rest };
}

const named = (key) => {
  const [ka, en, ru] = NAMES[key];
  return { key, name: { ka, en, ru } };
};

/** Parts of a comma-separated description that no rule knows are shown exactly as written. */
function readList(description) {
  const parts = description.split(/[,;\n]+/).map((part) => part.trim()).filter(Boolean);
  // Only a list that names known ingredients is a list of ingredients, not "sweet, spicy".
  const isList = parts.length > 1 && parts.some((part) => scan(part).found.length > 0);
  return parts.flatMap((part, index) => {
    const { found } = scan(part);
    if (found.length > 0) return found.map(({ key, at }) => ({ ...named(key), at: index + at / 1000 }));
    const label = part.replace(/\s*[-–:]?\s*\d[\d.,]*\s*(კგ|გრ|გ|მლ|ლ|ც|ცალი)?\.?\s*$/, "").replace(/[.\s]+$/, "");
    return isList && /^[ა-ჰ-]{3,}(\s+[ა-ჰ-]{2,})?$/.test(label) ? [{ key: "other", name: { ka: label, en: label, ru: label }, at: index }] : [];
  });
}

// A general word is dropped when the menu also names the exact thing.
const KINDS_OF = {
  pork: ["porkSkewer"],
  potato: ["wedges", "fries"],
  vegetables: ["pepper"],
  sauces: ["bbq", "mexicanSauce", "tkemali", "adjika", "pomegranateSauce"],
  ribs: ["porkRibs", "vealRibs", "smokedRibs"],
  cheese: ["mozzarella"],
  chicken: ["youngChicken", "tabaka", "wings", "chickenSkewer"],
  smokedRibs: ["porkRibs"],
};

/**
 * @param {import("../../shared/menuTransform.js").Product} product
 * @returns {Ingredient[]} in the order the menu names them; empty when it does not say
 */
export function ingredientsOf(product) {
  const name = (product?.name?.ka || "").replace(/[()„“"]/g, " ");
  // Decimal commas ("1,5კგ") do not separate ingredients.
  const description = (product?.description?.ka || "").replace(/(\d),(\d)/g, "$1.$2").replace(/[()„“"]/g, " ");

  const all = [
    ...scan(name).found.sort((a, b) => a.at - b.at).map(({ key }) => named(key)),
    ...readList(description).sort((a, b) => a.at - b.at),
  ];
  const keys = new Set(all.map((item) => item.key));
  const seen = new Set();
  return all.flatMap(({ key, name: label }) => {
    const id = key === "other" ? label.ka : key;
    // "ნეკნი" next to "ღორის ნეკნი" is the same thing said twice.
    if (seen.has(id) || KINDS_OF[key]?.some((kind) => keys.has(kind))) return [];
    seen.add(id);
    return [{ key, name: label }];
  });
}

/** One ingredient is the dish itself; there is nothing to take apart. */
export const canTakeApart = (ingredients) => ingredients.length > 1;

export const INGREDIENT_KEYS = [...Object.keys(NAMES), "other"];
