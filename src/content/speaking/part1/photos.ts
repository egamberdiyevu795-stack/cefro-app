import type { LicensedImage } from "@/domain/speaking/task";

/**
 * The owner's Part 1.2 photos (sent 2026-12-05, public/tasks/part1/*.webp, listed in public/tasks/README.md). Used by the
 * practice tasks and the Part 1.2 lessons. Most are Unsplash+ preview images with the Unsplash+ watermark: the owner chose
 * to use them as they are (2026-12-05), so they are only resized for the web, never cropped or edited.
 * `alt` is the image's alt text and, in a practice task, what the evaluator is told the picture shows.
 */
const OWNER_PHOTO = {
  author: "Stock photo chosen by the CEFRO owner (most from Unsplash+, shown with its watermark)",
  licence: "Unsplash+ preview, used as-is with the owner's approval (2026-12-05); resized only",
  retrievedAt: "2026-12-05",
} as const;

function photo(file: string, width: number, height: number, alt: string): LicensedImage {
  return { ...OWNER_PHOTO, src: `/tasks/part1/${file}`, sourceUrl: `public/tasks/part1/${file}`, width, height, alt };
}

export const OWNER_PHOTOS = {
  plane: photo(
    "plane-seat.webp",
    870,
    580,
    "Inside a plane: a man with grey hair and glasses sits in a window seat with a laptop and a paper cup of coffee. He smiles and looks back over his seat.",
  ),
  train: photo(
    "train-seat.webp",
    1200,
    800,
    "Inside a train: a young man sits alone on a blue seat next to a big window and looks out at the railway tracks and a red train on the next line.",
  ),
  supermarket: photo(
    "supermarket-family.webp",
    612,
    408,
    "In a supermarket: a smiling mother and father with two small children and a shopping trolley choose apples and other fruit from a big display.",
  ),
  market: photo(
    "open-air-market.webp",
    1200,
    778,
    "At an open-air market under a roof: a young man and a young woman laugh together next to a stall full of fresh vegetables and fruit. She holds a small box of berries.",
  ),
  cooking: photo(
    "cooking-at-home.webp",
    1200,
    801,
    "In a bright kitchen at home: a young man with glasses cuts fresh vegetables (peppers, tomatoes and salad leaves) on a wooden board next to the cooker.",
  ),
  fastFood: photo(
    "fast-food-burger.webp",
    1200,
    800,
    "Outdoors at a table under trees: a young man with a beard holds a big burger in both hands. Chips, a glass of orange juice and a cup of cola with a straw are in front of him.",
  ),
  online: photo(
    "online-lesson.webp",
    1200,
    801,
    "At home: a woman with curly hair sits at a desk, seen from behind, watching an online lesson on a computer screen. On the screen a teacher with grey hair writes on a green board. A small globe stands on the desk.",
  ),
  classroom: photo(
    "classroom-teacher.webp",
    1200,
    801,
    "In a classroom: a teacher stands at a green board with numbers on it and points at it. Children sit at their desks, seen from behind; two of them raise their hands.",
  ),
  car: photo(
    "driving-car.webp",
    612,
    408,
    "Inside a car, seen from the side: a smiling young man with a beard and a blue jacket drives with one hand on the steering wheel and holds a paper cup of coffee in the other hand. A bag is on the seat beside him.",
  ),
  bus: photo(
    "bus-commute.webp",
    1200,
    800,
    "Inside a city bus: a young woman with headphones round her neck and a sports bag over her shoulder stands holding a handrail with one hand and a green water bottle in the other. Other passengers sit behind her.",
  ),
  sandbox: photo(
    "sandbox-kids.webp",
    1200,
    800,
    "Outdoors in a park: three small children play with toy trucks and cars in a wooden sandbox. One boy sits on the edge, one leans over a toy truck and one kneels in the sand. A wooden climbing frame and tall trees are behind them.",
  ),
  tea: photo(
    "elderly-tea.webp",
    1200,
    675,
    "In a living room: three older friends, two men and a woman, sit on a sofa and talk over cups of tea. A teapot, a pie and biscuits are on the table in front of them.",
  ),
  reading: photo(
    "reading-library.webp",
    1200,
    801,
    "In a library: a young man with glasses sits on the floor in front of tall shelves full of books, reading an open book, one hand on his chin.",
  ),
  tv: photo(
    "watching-tv.webp",
    1200,
    800,
    "In a living room, seen from behind: a man relaxes on a sofa with his feet on a low table, holding a remote control and watching a football match on TV. A plant and a lamp stand nearby.",
  ),
} as const satisfies Record<string, LicensedImage>;
