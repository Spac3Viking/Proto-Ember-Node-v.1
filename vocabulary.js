'use strict';

// Green Fire Archive symbol names. Templates from Jake's Portable handoff
// (CC BY-NC-SA 4.0). The full Archive keyboard stays outside the app.
const vocabulary = (() => {
    const groups = {
        markers: [
            {"char":"●","name":"Dot"},
            {"char":"○","name":"Circle"},
            {"char":"◉","name":"Target"},
            {"char":"◆","name":"Diamond"},
            {"char":"◇","name":"Open diamond"},
            {"char":"■","name":"Square"},
            {"char":"▲","name":"Triangle up"},
            {"char":"▼","name":"Triangle down"},
            {"char":"★","name":"Star"},
            {"char":"✚","name":"Cross"},
            {"char":"×","name":"X"},
            {"char":"↑","name":"North"},
            {"char":"↓","name":"South"},
            {"char":"←","name":"West"},
            {"char":"→","name":"East"},
            {"char":"↗","name":"Northeast"},
            {"char":"↘","name":"Southeast"},
            {"char":"↙","name":"Southwest"},
            {"char":"↖","name":"Northwest"},
        ],
        elemental: [
            {"char":"🜃","name":"Earth – Form/Foundation"},
            {"char":"🜁","name":"Air – Breath/Signal"},
            {"char":"🜄","name":"Water – Flow/Emotion"},
            {"char":"🜂","name":"Fire – Will/Ignition"},
            {"char":"Æ","name":"Æther (Green Fire) – Preferred symbol"},
        ],
        futhark: [
            {"char":"ᚠ","name":"Fehu – Wealth/Spark"},
            {"char":"ᚢ","name":"Uruz – Strength/Force"},
            {"char":"ᚦ","name":"Thurisaz – Thor/Catalyst"},
            {"char":"ᚨ","name":"Ansuz – Odin/Wisdom"},
            {"char":"ᚱ","name":"Raidho – Journey/Path"},
            {"char":"ᚲ","name":"Kenaz – Torch/Craft"},
            {"char":"ᚷ","name":"Gebo – Gift/Contract"},
            {"char":"ᚹ","name":"Wunjo – Joy/Harmony"},
            {"char":"ᚺ","name":"Hagalaz – Hail/Collapse"},
            {"char":"ᚾ","name":"Nauthiz – Need/Tension"},
            {"char":"ᛁ","name":"Isa – Ice/Stillness"},
            {"char":"ᛃ","name":"Jera – Year/Harvest"},
            {"char":"ᛇ","name":"Eiwaz – Yew/Rebirth"},
            {"char":"ᛈ","name":"Perthro – Fate/Mystery"},
            {"char":"ᛉ","name":"Algiz – Elk/Protection"},
            {"char":"ᛋ","name":"Sowilo – Sun/Victory"},
            {"char":"ᛏ","name":"Tiwaz – Tyr/Honor"},
            {"char":"ᛒ","name":"Berkano – Birch/Growth"},
            {"char":"ᛖ","name":"Ehwaz – Horse/Trust"},
            {"char":"ᛗ","name":"Mannaz – Human/Self"},
            {"char":"ᛚ","name":"Laguz – Water/Intuition"},
            {"char":"ᛜ","name":"Ingwaz – Ing/Potential"},
            {"char":"ᛞ","name":"Dagaz – Day/Awakening"},
            {"char":"ᛟ","name":"Othala – Ancestry/Home"},
        ],
    };
    const colors = { amber: '#ffb558', green: '#89e596', blue: '#79c4ff', red: '#ff8380', violet: '#cca3ff', white: '#ffffff' };
    const templates = [
        "# Spiral\n\n## Observe · What did I notice directly?\n\n\n\n## Reflect · What might it mean? What am I assuming?\n\n\n\n## Act · What did I try?\n\n\n\n## Refine · What changed? What will I keep or change?\n\n\n\n## Relate · What does this connect to? Who should know?\n\n",
        "# Field observation\n\n## Date, place and conditions\n\n\n\n## What I saw, heard or measured\n\n\n\n## Source or image reference\n\n\n\n## Possible explanations\n\n\n\n## What remains uncertain\n\n\n\n## What to look for next time\n\n",
        "# Maintenance record\n\n## Item and location\n\n\n\n## Date and symptom\n\n\n\n## What I checked\n\n\n\n## Work performed and materials\n\n\n\n## How I verified the result\n\n\n\n## Next inspection and advice for the next keeper\n\n",
        "# After-action report\n\n## What did I intend?\n\n\n\n## What actually happened?\n\n\n\n## What explains the difference?\n\n\n\n## What should I repeat or change?\n\n\n\n## Who needs this lesson?\n\n",
        "# Apprentice exercise\n\n## What caught your attention?\n\n\n\n## Before looking it up, what do you predict?\n\n\n\n## What could you check in the field?\n\n\n\n## What surprised you?\n\n\n\n## How would you show someone else without the screen?\n\n",
    ];
    const initial = { group: 'markers', ...groups.markers[0], color: 'amber' };
    function valid(mark) {
        return mark && typeof mark.group === 'string' && typeof mark.color === 'string' &&
            Object.keys(mark).length === 4 && Object.hasOwn(colors, mark.color) && Object.hasOwn(groups, mark.group) &&
            groups[mark.group].some(item => item.char === mark.char && item.name === mark.name);
    }
    return { groups, colors, templates, initial, valid };
})();
if (typeof module !== 'undefined') module.exports = vocabulary;
