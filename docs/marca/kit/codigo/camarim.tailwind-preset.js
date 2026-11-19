/** Camarim — preset para Tailwind CSS (v3)
 *  tailwind.config.js:  presets: [require("./camarim.tailwind-preset.js")]
 *  Tailwind v4: use as variáveis de camarim-tokens.css dentro de @theme.
 */
module.exports = {
  theme: {
    extend: {
      colors: {
        camarim: {
          luz: "#CBF24A",
          coxia: "#111310",
          papel: "#F2F0E9",
          ensaio: "#E4E1D9",
        },
      },
      fontFamily: {
        sans: ['"Instrument Sans"', "ui-sans-serif", "system-ui", "sans-serif"],
      },
    },
  },
};
