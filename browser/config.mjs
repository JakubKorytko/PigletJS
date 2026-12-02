/** @import {Config} from "@jsdocs/browser/config.d" */

// Declared here because the server turns the @Parser line below into an assignment of the real value
let _production = false;
@Parser _production = false;

/** @type {Config} */
const config = {
  allowDebugging: true,

  enableCoreLogs: {
    info: false,
    warn: true,
    error: true,
  },
};

const production = _production;

export default config;
export { production };
