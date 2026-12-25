// Canonical foods: [name, aisle, ...aliases]. The longest alias found in a line wins,
// so "peanut butter" beats "butter" and "coconut milk" beats "milk".
export const AISLES = [
  "Fruit and veg", "Meat and fish", "Dairy and eggs", "Bakery", "Pantry",
  "Baking", "Herbs and spices", "Frozen", "Drinks", "Other",
] as const;

const F = "Fruit and veg", M = "Meat and fish", D = "Dairy and eggs", B = "Bakery",
  P = "Pantry", K = "Baking", H = "Herbs and spices", Z = "Frozen", Q = "Drinks";

const RAW: Record<string, string> = {
  [F]: "apple|banana|strawberry:strawberries|blueberry:blueberries|raspberry:raspberries|blackberry:blackberries|cranberry:cranberries|cherry:cherries|peach:peaches|pear|plum|apricot|mango:mangoes|pineapple|watermelon|cantaloupe|honeydew|melon|kiwi:kiwifruit|orange|lemon|lime|grapefruit|grape|pomegranate|fig|date|rhubarb|persimmon:persimmons:persimmon pulp|nectarine|papaya|prune|tomatillo|avocado|chile pepper:green chillies:green chilli|tomato:tomatoes|cherry tomato:cherry tomatoes:grape tomatoes|onion|red onion|green onion:green onions:scallion:scallions:spring onion:spring onions|shallot|garlic|ginger:ginger root|potato:potatoes|sweet potato:sweet potatoes:yam|carrot|celery|cucumber|bell pepper:bell peppers:green pepper:red pepper|jalapeno:jalapeño:jalapeno pepper|chile pepper:chili pepper:chile peppers:chili peppers:habanero|zucchini:zucchinis:courgette:courgettes|squash|butternut squash|pumpkin|eggplant:aubergine:aubergines|mushroom|spinach|lettuce|romaine:cos lettuce|kale|arugula|salad greens:mixed greens|cabbage|coleslaw mix|broccoli|cauliflower|asparagus|green bean:green beans|pea:peas|corn|beet:beetroot|radish|fennel|leek|brussels sprout:brussels sprouts",
  [M]: "chicken|chicken breast:chicken breasts|chicken thigh:chicken thighs|turkey|ground turkey|duck|beef|ground beef:beef mince:minced beef|steak|pork|pork chop:pork chops|bacon|ham|sausage|prosciutto|pepperoni|salami|lamb|veal|venison|salmon|tuna|cod|halibut|tilapia|fish|shrimp:prawn:prawns|crab:crabmeat|lobster|scallop|clam|mussel|oyster|anchovy:anchovies",
  [D]: "butter|margarine|milk|buttermilk|cream|heavy cream:heavy whipping cream:whipping cream:double cream|sour cream|whipped cream|whipped topping|half-and-half:half and half|cream cheese|cheese|cheddar cheese:cheddar|parmesan cheese:parmesan|mozzarella cheese:mozzarella|feta cheese:feta|ricotta cheese:ricotta|mascarpone cheese:mascarpone|goat cheese|blue cheese:gorgonzola|gruyere cheese:gruyere:gruyère|swiss cheese|provolone cheese:provolone|brie|monterey jack cheese:monterey jack|pepperjack cheese:pepperjack|romano cheese:romano|cotija cheese:cotija:queso fresco|irish cream|yogurt:yoghurt|egg:eggs|egg white:egg whites|egg yolk:egg yolks|evaporated milk|sweetened condensed milk|condensed milk",
  [B]: "bread|bread cubes|tortilla|pie crust:pie crusts:pie shell:pie pastry:pastry for|puff pastry|phyllo:filo|crescent roll:crescent rolls|bun|roll|baguette|pita|croissant|ladyfinger|pound cake|angel food cake|biscuit|wonton wrapper:wonton wrappers",
  [P]: "olive oil|vegetable oil|oil|canola oil|coconut oil|sesame oil|vinegar|apple cider vinegar:cider vinegar|balsamic vinegar|rice vinegar|soy sauce|miso:miso paste|fish sauce|worcestershire sauce|hot sauce:hot pepper sauce|mustard|mayonnaise|ketchup|salsa|tomato sauce|tomato paste:tomato purée:tomato puree|tomato sauce:passata|canned tomatoes:chopped tomatoes:tinned tomatoes|kidney bean:kidney beans|tahini|marinara sauce|chicken broth:chicken stock|beef broth:beef stock|vegetable broth:vegetable stock|rice|pasta|spaghetti|linguine|orzo|gnocchi|macaroni|noodle|quinoa|couscous|oat:oats|cereal|granola|bean:beans|black bean:black beans|chickpea:chickpeas:garbanzo|lentil|coconut milk|cream of coconut|peanut butter|apple butter|almond butter|jam|jelly|preserves|marmalade|honey|maple syrup|corn syrup|syrup|molasses|walnut|pecan|almond|peanut|cashew|pistachio|hazelnut|pine nut:pine nuts|macadamia|sesame seed:sesame seeds|poppy seed:poppy seeds|sunflower seed:sunflower seeds|pumpkin seed:pumpkin seeds|chia seed:chia seeds|flaxseed:flax seed|raisin|dried cranberries:dried cranberry|currant|olive|pickle|caper|water|applesauce|pie filling|apple pie filling|cherry pie filling|pudding mix|gelatin:jell-o|cake mix|cracker|graham cracker:graham crackers|graham cracker crust|cookie|marshmallow|almond milk|soy milk|oat milk|tofu|bread crumbs:breadcrumbs|salad dressing:dressing|italian dressing|ranch dressing|liquid smoke|cooking spray|agave nectar:agave syrup|barbecue sauce:barbeque sauce|pretzels:pretzel|nori|food coloring|chocolate syrup|caramel",
  [K]: "flour:all-purpose flour:plain flour|whole wheat flour|bread flour|self-rising flour|almond flour|cornmeal|cornstarch:cornflour|sugar:white sugar:granulated sugar:caster sugar|brown sugar|confectioners' sugar:confectioners sugar:powdered sugar:icing sugar|sweetener|baking powder|baking soda|yeast|salt|shortening|lard|vanilla:vanilla extract|almond extract|extract|cocoa:cocoa powder|chocolate|chocolate chips:chocolate chip|white chocolate|butterscotch chips|coconut|cream of tartar|sprinkles|pectin|xanthan gum",
  [H]: "black pepper:ground black pepper:pepper|cayenne pepper:cayenne|red pepper flakes:crushed red pepper|cinnamon|nutmeg|clove|allspice|ginger powder:ground ginger|cardamom|cumin|coriander|turmeric|curry powder|curry paste|chili powder:chilli powder|red pepper flakes:chilli flakes|paprika|oregano|basil|thyme|rosemary|sage|parsley|cilantro:fresh coriander|dill|mint|chive|tarragon|bay leaf:bay leaves|italian seasoning:italian herbs|seasoning:spice mix|pumpkin pie spice|apple pie spice|garlic powder|onion powder|mustard powder:dry mustard|saffron|vanilla bean|lemon juice|lime juice|lemon zest|lime zest|orange zest",
  [Z]: "ice cream|sherbet|sorbet|frozen yogurt|ice:ice cubes",
  [Q]: "apple juice:apple cider|orange juice|cranberry juice|pineapple juice|pomegranate juice|lemonade|limeade|juice|wine|white wine|red wine|champagne:sparkling wine|beer|sherry|bitters|rum|vodka|tequila|whiskey:whisky:bourbon|brandy|gin|liqueur|triple sec|schnapps|soda|club soda|ginger ale|lemon-lime soda|tonic water|coffee|espresso|tea",
};

export type Food = { key: string; aisle: string; re: RegExp; length: number };

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

export const FOODS: Food[] = Object.entries(RAW)
  .flatMap(([aisle, list]) =>
    list.split("|").flatMap((entry) => {
      const [key, ...aliases] = entry.split(":");
      return [key, ...aliases].map((a) => ({
        key,
        aisle,
        length: a.length,
        re: new RegExp(`(^|[^a-z])${esc(a)}(es|s)?(?![a-z])`),
      }));
    }),
  )
  .sort((a, b) => b.length - a.length);

/** Assumed to be in every kitchen, so they never count against a pantry match. */
export const STAPLES = new Set(["water", "salt", "black pepper", "cooking spray", "ice", "oil", "vegetable oil"]);
