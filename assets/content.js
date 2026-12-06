// The climate notes and "reduce first" tips that show up on item and bin pages.
// keep these short, and any climate fact needs a source link
window.DT_CONTENT = (function () {
  const SRC = {
    epaFood: { label: "EPA", url: "https://www.epa.gov/land-research/quantifying-methane-emissions-landfilled-food-waste" },
    epaRecycle: { label: "EPA", url: "https://www.epa.gov/recycle/recycling-basics-and-benefits" },
    epaLiion: { label: "EPA", url: "https://www.epa.gov/recycle/used-lithium-ion-batteries" },
    epaHhw: { label: "EPA", url: "https://www.epa.gov/hw/household-hazardous-waste-hhw" },
    epaHierarchy: { label: "EPA", url: "https://www.epa.gov/smm/sustainable-materials-management-non-hazardous-materials-and-waste-management-hierarchy" },
  };

  // one line per bin type. the comments are the bit of the EPA page each one is based on
  const CLIMATE = {
    // EPA: "An estimated 58 percent of the fugitive methane emissions ... are from landfilled food waste"
    compost: { text: "About 58% of the methane escaping US landfills comes from food waste. Composting keeps it out.", src: SRC.epaFood },
    // EPA: recycling reduces the need to extract timber, water and minerals, and conserves energy
    recycle: { text: "Recycling means less new timber and minerals get extracted, and it conserves energy.", src: SRC.epaRecycle },
    // EPA: Li-ion batteries in trash can become a fire hazard; trashing them loses critical minerals
    multibin: { text: "Lithium batteries in the trash can start fires, and their critical minerals are lost for good.", src: SRC.epaLiion },
    // EPA hierarchy: source reduction and reuse is the most environmentally preferred strategy
    landfill: { text: "Not recyclable here. The EPA ranks avoiding and reusing waste above every other option.", src: SRC.epaHierarchy },
  };

  // items where the normal note for their bin doesn't really fit.
  // "special" doesn't get a default note at all since it's a mix of cardboard, books, clothes, hazardous waste etc
  const ITEM_CLIMATE = {
    cardboard: CLIMATE.recycle,
    "household-hazardous-waste": { text: "Hazardous waste thrown in the trash can pollute the environment and harm people.", src: SRC.epaHhw },
  };

  // "How to reduce it" tips, shown next to the bin answer on every item page.
  // these are just suggestions, not climate claims, so they don't need sources.
  // every item in the guide should have one. a few share the same advice
  const BOTTLE = "Carry a refillable bottle.";
  const TOTE = "Keep a tote bag in your backpack.";
  const PACK_LUNCH = "Pack food in a reusable container instead.";
  const PEN = "Choose a refillable pen and swap the refill.";
  const BOOK = "Borrow from the library, buy used, or pass books on when you're done.";
  const CANNED = "Buying dried beans and fresh produce instead of canned means fewer cans.";
  const DISCS = "Stream or borrow from the library instead of buying discs, and give away ones you don't play.";
  const DEVICE = "Repair it before replacing it, and sell or donate devices that still work.";
  const APPLIANCE = "Repair it if you can, or give a working one to a friend or a thrift store.";
  const SHRED = "Only shred what's actually sensitive, and switch statements and bills to paperless.";
  const REDUCE = {
    "aerosol-can": "Pump sprays and solid versions, like stick deodorant, do the same job without a pressurized can.",
    "aluminum-can": BOTTLE,
    "aluminum-foil": PACK_LUNCH,
    "audio-equipment": DEVICE,
    battery: "Rechargeable batteries mean fewer to drop off.",
    "bottle-food-beverage": BOTTLE,
    "bulk-recycling": "Before a big cleanout, offer furniture and supplies to other departments or a reuse program.",
    "can-food-beverage": CANNED,
    "candy-bar-wrapper": "Buy candy from bulk bins with your own container.",
    cardboard: "Reuse boxes for moving and shipping, and group online orders so fewer boxes show up.",
    "cassette-tape": "If it still plays, pass it on to a thrift store or a friend who collects them.",
    cd: DISCS,
    "cell-phone": "A case and screen protector help a phone last. Sell or trade in your old one.",
    "chip-bag": "Buy the big bag and portion snacks into a reusable container.",
    clothing: "Mend, swap or donate clothes you don't wear, and try secondhand before buying new.",
    "compact-fluorescent-lamp-cfl-bulb": "LED bulbs usually last longer than CFLs, so you replace them less often.",
    compost: "Plan meals and store food well so less of it turns into scraps.",
    "computer-and-peripheral": "Upgrade memory or storage instead of replacing the whole computer, and donate working ones.",
    "confidential-document-shredding": SHRED,
    "containers-non-food-beverage": "Buy refills or bigger sizes of things like soap and cleaner.",
    dvd: DISCS,
    electronics: DEVICE,
    "energy-bar-wrapper": "Make your own snacks or buy from bulk bins, and carry them in a reusable container.",
    "expanded-polystyrene-foam": "Bring your own container for takeout leftovers.",
    "film-plastic": "Buy produce loose and bring your own bags.",
    "floppy-disk": "Copy the files you need to storage you already use, so the disks can go.",
    "fluorescent-bulb-tube": "LED replacements usually last longer, so there are fewer tubes to deal with.",
    "food-waste-organics": "Take only what you'll eat. Uneaten food is the waste to avoid first.",
    freezer: "Share one with roommates, and sell or pass it on instead of tossing it at move-out.",
    "glass-food-beverage": BOTTLE,
    "grocery-bag-paper": TOTE,
    "hardbound-book": BOOK,
    "household-hazardous-waste": "Buy only as much as you need, and use it up or give leftovers to someone who will.",
    "inkjet-cartridge": "Print less, use draft mode, and look at printers with refillable ink tanks.",
    "junk-mail": "Opt out of mailing lists and catalogs you don't read.",
    "kitchen-appliance": APPLIANCE,
    landfill: "Find a reusable version of whatever you throw away most often.",
    "light-bulb": "Choose LED bulbs, which last longer, and turn off lights you aren't using.",
    magazine: "Read it online, or share a subscription with friends.",
    metal: "Fix metal furniture and tools, or give them to someone who can use them.",
    microfilm: "Digitize what you need to keep, so there's less film to store or toss.",
    newspaper: "Read the news online, or share a paper.",
    "office-appliance": "Share printers and copiers, and keep them maintained so they last.",
    "office-supplies": "Reuse binders and folders, and check for spares before ordering new ones.",
    "packing-peanuts-air-pillows": "Save them for your own shipments, or ask sellers for less packaging.",
    paper: "Print double-sided, or read it on screen.",
    "paper-shredding": SHRED,
    "paperback-book": BOOK,
    "paperboard-chipboard-e-g-cereal-and-tissue-boxes": "Buy bigger boxes or from bulk bins instead of lots of small packages.",
    pens: PEN,
    "phone-book": "Opt out of phone book delivery if you don't use it.",
    "pipette-tip-box": "Ask your supplier about refill packs so the same box gets reused.",
    "pla-polyactic-acid": "Compostable still gets made and hauled. A mug or reusable cup skips the bin.",
    "plastic-bag-film": TOTE,
    "plastic-container-1-2": "Buy bigger containers or refills instead of lots of small ones.",
    "plastic-container-3-7": "Bring your own container when takeout allows it.",
    "plastic-wrap": PACK_LUNCH,
    "pyrex-glass": "Avoid sudden temperature changes so glass bakeware doesn't crack, and donate pieces you don't use.",
    "red-solo-cup": "Bring a reusable cup to the party.",
    "refrigerator-mini-or-full-size": "Share a mini fridge with roommates, and sell or pass it on instead of tossing it at move-out.",
    "scrap-metal": "Use offcuts in your next project before scrapping them.",
    "small-electronic": "Keep one good charger and cable instead of buying more, and pass on gadgets that still work.",
    "softbound-book": BOOK,
    "steel-cans": CANNED,
    "sticky-notes": "Use a notes app or the back of scrap paper for quick notes.",
    "tin-can": CANNED,
    toner: "Print less and double-sided, and use remanufactured cartridges when you can.",
    transparency: "Show slides from a screen instead of printing transparencies.",
    "ups-battery": "Replace just the battery instead of the whole unit.",
    "video-tapes-vhs": "Digitize the tapes you want to keep, and stream instead of buying physical copies.",
    "visual-equipment": DEVICE,
    "wooden-pallet": "Return pallets to the supplier, or reuse them for storage and projects.",
    "writing-instruments": PEN,
  };

  // "Easy to get wrong" list. I picked these by hand from the A-Z guide, it's not based on any
  // real waste audit data. if I find some, reorder these to match it
  const MISTAKES = [
    "chip-bag",
    "plastic-bag-film",
    "expanded-polystyrene-foam",
    "pla-polyactic-acid",
    "red-solo-cup",
    "food-waste-organics",
    "aluminum-foil",
    "battery",
    "cardboard",
    "writing-instruments",
  ];

  return { CLIMATE, ITEM_CLIMATE, REDUCE, MISTAKES };
})();
