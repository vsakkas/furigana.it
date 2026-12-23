"use strict";
var kuromojin = (() => {
  var __defProp = Object.defineProperty;
  var __getOwnPropDesc = Object.getOwnPropertyDescriptor;
  var __getOwnPropNames = Object.getOwnPropertyNames;
  var __hasOwnProp = Object.prototype.hasOwnProperty;
  var __esm = (fn, res, err) => function __init() {
    if (err) throw err[0];
    try {
      return fn && (res = (0, fn[__getOwnPropNames(fn)[0]])(fn = 0)), res;
    } catch (e) {
      throw err = [e], e;
    }
  };
  var __commonJS = (cb, mod) => function __require() {
    try {
      return mod || (0, cb[__getOwnPropNames(cb)[0]])((mod = { exports: {} }).exports, mod), mod.exports;
    } catch (e) {
      throw mod = 0, e;
    }
  };
  var __export = (target, all) => {
    for (var name in all)
      __defProp(target, name, { get: all[name], enumerable: true });
  };
  var __copyProps = (to, from, except, desc) => {
    if (from && typeof from === "object" || typeof from === "function") {
      for (let key of __getOwnPropNames(from))
        if (!__hasOwnProp.call(to, key) && key !== except)
          __defProp(to, key, { get: () => from[key], enumerable: !(desc = __getOwnPropDesc(from, key)) || desc.enumerable });
    }
    return to;
  };
  var __toCommonJS = (mod) => __copyProps(__defProp({}, "__esModule", { value: true }), mod);

  // node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/analyzer/Analyzer.js
  var require_Analyzer = __commonJS({
    "node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/analyzer/Analyzer.js"(exports) {
      "use strict";
      Object.defineProperty(exports, "__esModule", { value: true });
      exports.Analyzer = void 0;
      exports.splitByPunctuation = splitByPunctuation;
      var PUNCTUATION = /、|。/;
      var NONE = -1;
      var FIRST_ROWS = 4096;
      var FIRST_POSITIONS = 1024;
      var KEPT_ROWS = 1 << 18;
      var SHORT_TEXTS_BEFORE_RELEASE = 100;
      function splitByPunctuation(text) {
        const sentences = [];
        let tail = text;
        while (tail !== "") {
          const index = tail.search(PUNCTUATION);
          if (index < 0) {
            sentences.push(tail);
            break;
          }
          sentences.push(tail.substring(0, index + 1));
          tail = tail.substring(index + 1);
        }
        return sentences;
      }
      var Analyzer = class {
        constructor(dictionary) {
          this.matched = new Int32Array(512);
          this.capacity = FIRST_ROWS;
          this.nodeEntry = new Int32Array(this.capacity);
          this.nodeStart = new Int32Array(this.capacity);
          this.nodeEnd = new Int32Array(this.capacity);
          this.nodeRight = new Int16Array(this.capacity);
          this.nodePrev = new Int32Array(this.capacity);
          this.nodeNext = new Int32Array(this.capacity);
          this.nodeTotal = new Float64Array(this.capacity);
          this.endHead = new Int32Array(FIRST_POSITIONS);
          this.endTail = new Int32Array(FIRST_POSITIONS);
          this.shortTexts = 0;
          this.usedRows = 0;
          this.trie = dictionary.trie;
          this.wordOffsets = dictionary.wordOffsets;
          this.knownLeft = dictionary.known.left;
          this.knownRight = dictionary.known.right;
          this.knownCost = dictionary.known.cost;
          this.knownFeatures = dictionary.knownFeatures;
          this.classOffsets = dictionary.classOffsets;
          this.classEntries = dictionary.classEntries;
          this.unknownLeft = dictionary.unknown.left;
          this.unknownRight = dictionary.unknown.right;
          this.unknownCost = dictionary.unknown.cost;
          this.unknownFeatures = dictionary.unknownFeatures;
          this.charClass = dictionary.charClass;
          this.classInvoke = dictionary.classInvoke;
          this.classGrouping = dictionary.classGrouping;
          this.connection = dictionary.connectionCosts;
          this.backwardSize = dictionary.connectionCosts[1];
        }
        grow() {
          const capacity = this.capacity * 2;
          const copy = (array) => {
            const larger = new array.constructor(capacity);
            larger.set(array);
            return larger;
          };
          this.nodeEntry = copy(this.nodeEntry);
          this.nodeStart = copy(this.nodeStart);
          this.nodeEnd = copy(this.nodeEnd);
          this.nodeRight = copy(this.nodeRight);
          this.nodePrev = copy(this.nodePrev);
          this.nodeNext = copy(this.nodeNext);
          this.nodeTotal = copy(this.nodeTotal);
          this.capacity = capacity;
        }
        /**
         * Go back to tables of the first size when the texts no longer need the large ones.
         * The large tables are kept while long texts come: making them again for each long text
         * would cost time and garbage collections.
         * @param rows number of rows that the last analysis used
         * @param length length of the text of the last analysis
         */
        releaseLargeTables(rows, length) {
          if (rows > KEPT_ROWS || length >= KEPT_ROWS) {
            this.shortTexts = 0;
            return;
          }
          if (++this.shortTexts < SHORT_TEXTS_BEFORE_RELEASE)
            return;
          this.shortTexts = 0;
          if (this.capacity > KEPT_ROWS) {
            this.capacity = FIRST_ROWS;
            this.nodeEntry = new Int32Array(FIRST_ROWS);
            this.nodeStart = new Int32Array(FIRST_ROWS);
            this.nodeEnd = new Int32Array(FIRST_ROWS);
            this.nodeRight = new Int16Array(FIRST_ROWS);
            this.nodePrev = new Int32Array(FIRST_ROWS);
            this.nodeNext = new Int32Array(FIRST_ROWS);
            this.nodeTotal = new Float64Array(FIRST_ROWS);
          }
          if (this.endHead.length > KEPT_ROWS) {
            this.endHead = new Int32Array(FIRST_POSITIONS);
            this.endTail = new Int32Array(FIRST_POSITIONS);
          }
        }
        /**
         * Analyze `text` as one piece and append its tokens to `tokens`.
         * `word_position` continues from the last token of `tokens`.
         * @param view the entries of the dictionary that the analysis sees: the ones of a dictionary version
         */
        analyze(text, tokens, view) {
          this.addTokens(text, tokens, view);
          if (this.capacity > KEPT_ROWS || this.endHead.length > KEPT_ROWS) {
            this.releaseLargeTables(this.usedRows, text.length);
          }
          return tokens;
        }
        /**
         * It leaves the number of rows that it used in `usedRows`.
         * It does not return the number: the function is faster when it returns nothing.
         */
        addTokens(text, tokens, view) {
          const length = text.length;
          this.usedRows = 0;
          if (length === 0)
            return;
          if (this.endHead.length < length + 1) {
            this.endHead = new Int32Array(length * 2 + 1);
            this.endTail = new Int32Array(length * 2 + 1);
          }
          const endHead = this.endHead;
          const endTail = this.endTail;
          endHead.fill(NONE, 0, length + 1);
          const { trie, matched, connection, backwardSize, charClass } = this;
          const { wordOffsets, knownLeft, knownRight, knownCost } = this;
          const { classOffsets, classEntries, unknownLeft, unknownRight, unknownCost, classInvoke, classGrouping } = this;
          let { nodeEntry, nodeStart, nodeEnd, nodeRight, nodePrev, nodeNext, nodeTotal } = this;
          nodeRight[0] = 0;
          nodeTotal[0] = 0;
          nodeNext[0] = NONE;
          nodePrev[0] = NONE;
          endHead[0] = endTail[0] = 0;
          let count = 1;
          let pairs = 0;
          const limit = view.entryCount;
          const wordEntries = view.wordEntries;
          for (let start = 0; start < length; start++) {
            const head = text.charCodeAt(start);
            let isPair = false;
            if (head >= 55296 && head <= 56319 && start + 1 < length) {
              const low = text.charCodeAt(start + 1);
              isPair = low >= 56320 && low <= 57343;
            }
            const firstPrev = endHead[start];
            if (firstPrev !== NONE) {
              const matches = trie.commonPrefixMatches(text, start, matched);
              let live = 0;
              for (let m = 0; m < matches; m++) {
                const word = matched[m * 2];
                const end = matched[m * 2 + 1];
                let alive = false;
                const to = wordOffsets[word + 1];
                for (let k = wordOffsets[word]; k < to; k++) {
                  const entry = wordEntries[k];
                  if (entry >= limit)
                    continue;
                  alive = true;
                  const left = knownLeft[entry];
                  let best2 = NONE;
                  let bestCost2 = Infinity;
                  for (let p = firstPrev; p !== NONE; p = nodeNext[p]) {
                    const cost = nodeTotal[p] + connection[nodeRight[p] * backwardSize + left + 2];
                    if (cost < bestCost2) {
                      bestCost2 = cost;
                      best2 = p;
                    }
                  }
                  if (count === this.capacity) {
                    this.grow();
                    ({ nodeEntry, nodeStart, nodeEnd, nodeRight, nodePrev, nodeNext, nodeTotal } = this);
                  }
                  const node = count++;
                  nodeEntry[node] = entry;
                  nodeStart[node] = start;
                  nodeEnd[node] = end;
                  nodeRight[node] = knownRight[entry];
                  nodePrev[node] = best2;
                  nodeTotal[node] = bestCost2 + knownCost[entry];
                  nodeNext[node] = NONE;
                  if (endHead[end] === NONE) {
                    endHead[end] = node;
                  } else {
                    nodeNext[endTail[end]] = node;
                  }
                  endTail[end] = node;
                }
                if (alive)
                  live++;
              }
              const classId = charClass[head];
              if (live === 0 || classInvoke[classId] === 1) {
                let end = isPair ? start + 2 : start + 1;
                if (classGrouping[classId] === 1) {
                  while (end < length && charClass[text.charCodeAt(end)] === classId) {
                    const code = text.charCodeAt(end);
                    if (code >= 55296 && code <= 56319 && end + 1 < length) {
                      const low = text.charCodeAt(end + 1);
                      end += low >= 56320 && low <= 57343 ? 2 : 1;
                    } else {
                      end++;
                    }
                  }
                }
                const to = classOffsets[classId + 1];
                for (let k = classOffsets[classId]; k < to; k++) {
                  const entry = classEntries[k];
                  const left = unknownLeft[entry];
                  let best2 = NONE;
                  let bestCost2 = Infinity;
                  for (let p = firstPrev; p !== NONE; p = nodeNext[p]) {
                    const cost = nodeTotal[p] + connection[nodeRight[p] * backwardSize + left + 2];
                    if (cost < bestCost2) {
                      bestCost2 = cost;
                      best2 = p;
                    }
                  }
                  if (count === this.capacity) {
                    this.grow();
                    ({ nodeEntry, nodeStart, nodeEnd, nodeRight, nodePrev, nodeNext, nodeTotal } = this);
                  }
                  const node = count++;
                  nodeEntry[node] = entry;
                  nodeStart[node] = ~start;
                  nodeEnd[node] = end;
                  nodeRight[node] = unknownRight[entry];
                  nodePrev[node] = best2;
                  nodeTotal[node] = bestCost2 + unknownCost[entry];
                  nodeNext[node] = NONE;
                  if (endHead[end] === NONE) {
                    endHead[end] = node;
                  } else {
                    nodeNext[endTail[end]] = node;
                  }
                  endTail[end] = node;
                }
              }
            }
            if (isPair) {
              pairs++;
              start++;
            }
          }
          let best = NONE;
          let bestCost = Infinity;
          for (let p = endHead[length]; p !== NONE; p = nodeNext[p]) {
            const cost = nodeTotal[p] + connection[nodeRight[p] * backwardSize + 2];
            if (cost < bestCost) {
              bestCost = cost;
              best = p;
            }
          }
          let path = NONE;
          for (let node = best; node > 0; ) {
            const prev = nodePrev[node];
            nodeNext[node] = path;
            path = node;
            node = prev;
          }
          this.usedRows = count;
          if (path === NONE)
            return;
          const lastPosition = tokens.length > 0 ? tokens[tokens.length - 1].word_position : 0;
          const knownFeatures = this.knownFeatures;
          let passedPairs = 0;
          let scanned = 0;
          for (let node = path; node !== NONE; node = nodeNext[node]) {
            const rawStart = nodeStart[node];
            const start = rawStart < 0 ? ~rawStart : rawStart;
            const end = nodeEnd[node];
            if (pairs > 0) {
              for (; scanned < start; scanned++) {
                const code = text.charCodeAt(scanned);
                if (code >= 55296 && code <= 56319 && scanned + 1 < start) {
                  const low = text.charCodeAt(scanned + 1);
                  if (low >= 56320 && low <= 57343) {
                    passedPairs++;
                    scanned++;
                  }
                }
              }
            }
            const position = lastPosition + start - passedPairs + 1;
            const entry = nodeEntry[node];
            if (rawStart < 0) {
              const features = this.unknownFeatures[entry];
              tokens.push({
                word_id: entry * 10,
                word_type: "UNKNOWN",
                word_position: position,
                surface_form: text.slice(start, end),
                pos: features[0],
                pos_detail_1: features[1],
                pos_detail_2: features[2],
                pos_detail_3: features[3],
                conjugated_type: features[4],
                conjugated_form: features[5],
                basic_form: features[6]
              });
            } else {
              tokens.push(knownFeatures.token(entry, position, text.slice(start, end)));
            }
          }
        }
      };
      exports.Analyzer = Analyzer;
    }
  });

  // node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/analyzer/DictionaryVersions.js
  var require_DictionaryVersions = __commonJS({
    "node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/analyzer/DictionaryVersions.js"(exports) {
      "use strict";
      Object.defineProperty(exports, "__esModule", { value: true });
      exports.dictionaryVersionError = dictionaryVersionError;
      exports.createDictionaryView = createDictionaryView;
      exports.createDefaultView = createDefaultView;
      var NOT_SEEN = 2147483647;
      var DATE = /^\d{4}-\d{2}-\d{2}$/;
      function dictionaryVersionError(value, versions) {
        if (versions === null) {
          return new Error(`dictionaryVersion cannot be used with this dictionary: a dictionary of kuromoji.js has no versions.`);
        }
        if (typeof value !== "string" || !DATE.test(value)) {
          return new Error(`dictionaryVersion must be a date written as YYYY-MM-DD: ${JSON.stringify(value)}`);
        }
        const newest = versions[versions.length - 1].date;
        if (value > newest) {
          return new Error(`dictionaryVersion "${value}" is later than the newest version "${newest}" of the loaded dictionary. A newer kuromojin may have this version.`);
        }
        const dates = versions.map((version) => `"${version.date}"`).join(", ");
        return new Error(`dictionaryVersion "${value}" is not a version of the loaded dictionary. Its versions are ${dates}.`);
      }
      function createDictionaryView(dictionary, versions, date) {
        let entryCount = versions[0].entryCount;
        const removed = /* @__PURE__ */ new Set();
        for (const version of versions) {
          if (version.date > date)
            break;
          entryCount = version.entryCount;
          for (const number of version.removed)
            removed.add(number);
        }
        if (removed.size === 0)
          return { entryCount, wordEntries: dictionary.wordEntries };
        const wordEntries = dictionary.wordEntries.slice();
        for (let i = 0; i < wordEntries.length; i++) {
          if (removed.has(wordEntries[i]))
            wordEntries[i] = NOT_SEEN;
        }
        return { entryCount, wordEntries };
      }
      function createDefaultView(dictionary) {
        const versions = dictionary.versions;
        return versions !== null ? createDictionaryView(dictionary, versions, versions[0].date) : { entryCount: dictionary.known.left.length, wordEntries: dictionary.wordEntries };
      }
    }
  });

  // node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/analyzer/DoubleArrayTrie.js
  var require_DoubleArrayTrie = __commonJS({
    "node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/analyzer/DoubleArrayTrie.js"(exports) {
      "use strict";
      Object.defineProperty(exports, "__esModule", { value: true });
      exports.DoubleArrayTrie = void 0;
      var DoubleArrayTrie = class {
        constructor(base, check) {
          this.base = base;
          this.check = check;
        }
        commonPrefixMatches(text, start, out) {
          const { base, check } = this;
          const length = text.length;
          const limit = out.length >> 1;
          let parent = 0;
          let found = 0;
          let i = start;
          while (i < length) {
            const code = text.charCodeAt(i++);
            let child;
            if (code < 128) {
              if (code === 0)
                break;
              child = base[parent] + code;
              if (check[child] !== parent)
                break;
              parent = child;
            } else if (code < 2048) {
              child = base[parent] + (code >>> 6 | 192);
              if (check[child] !== parent)
                break;
              parent = child;
              child = base[parent] + (code & 63 | 128);
              if (check[child] !== parent)
                break;
              parent = child;
            } else if (code < 55296 || code > 57343) {
              child = base[parent] + (code >>> 12 | 224);
              if (check[child] !== parent)
                break;
              parent = child;
              child = base[parent] + (code >> 6 & 63 | 128);
              if (check[child] !== parent)
                break;
              parent = child;
              child = base[parent] + (code & 63 | 128);
              if (check[child] !== parent)
                break;
              parent = child;
            } else {
              if (code > 56319 || i >= length)
                break;
              const low = text.charCodeAt(i);
              if (low < 56320 || low > 57343)
                break;
              i++;
              const point = (code - 55296) * 1024 + 65536 + (low - 56320);
              child = base[parent] + (point >>> 18 | 240);
              if (check[child] !== parent)
                break;
              parent = child;
              child = base[parent] + (point >> 12 & 63 | 128);
              if (check[child] !== parent)
                break;
              parent = child;
              child = base[parent] + (point >> 6 & 63 | 128);
              if (check[child] !== parent)
                break;
              parent = child;
              child = base[parent] + (point & 63 | 128);
              if (check[child] !== parent)
                break;
              parent = child;
            }
            const leaf = base[parent];
            if (check[leaf] === parent) {
              const value = base[leaf];
              if (value <= 0 && found < limit) {
                out[found * 2] = -value - 1;
                out[found * 2 + 1] = i;
                found++;
              }
            }
          }
          return found;
        }
      };
      exports.DoubleArrayTrie = DoubleArrayTrie;
    }
  });

  // node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/analyzer/loader/bytes.js
  var require_bytes = __commonJS({
    "node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/analyzer/loader/bytes.js"(exports) {
      "use strict";
      Object.defineProperty(exports, "__esModule", { value: true });
      exports.Utf8Reader = exports.readDifferences = exports.readInt32 = exports.readInt16 = exports.toInt32Array = exports.toUint16Array = exports.toInt16Array = void 0;
      var aligned = (bytes, width) => {
        const length = bytes.byteLength - bytes.byteLength % width;
        return bytes.byteOffset % width === 0 ? bytes.subarray(0, length) : new Uint8Array(bytes.subarray(0, length));
      };
      var toInt16Array = (bytes) => {
        const source = aligned(bytes, 2);
        return new Int16Array(source.buffer, source.byteOffset, source.byteLength / 2);
      };
      exports.toInt16Array = toInt16Array;
      var toUint16Array = (bytes) => {
        const source = aligned(bytes, 2);
        return new Uint16Array(source.buffer, source.byteOffset, source.byteLength / 2);
      };
      exports.toUint16Array = toUint16Array;
      var toInt32Array = (bytes) => {
        const source = aligned(bytes, 4);
        return new Int32Array(source.buffer, source.byteOffset, source.byteLength / 4);
      };
      exports.toInt32Array = toInt32Array;
      var readInt16 = (bytes, index) => {
        if (bytes.length < index + 2)
          return 0;
        return (bytes[index] | bytes[index + 1] << 8) << 16 >> 16;
      };
      exports.readInt16 = readInt16;
      var readInt32 = (bytes, index) => {
        if (bytes.length < index + 4)
          return 0;
        return bytes[index] | bytes[index + 1] << 8 | bytes[index + 2] << 16 | bytes[index + 3] << 24;
      };
      exports.readInt32 = readInt32;
      var readDifferences = (planes) => {
        const count = Math.floor(planes.length / 3);
        const output = new Int32Array(count);
        let previous = 0;
        for (let i = 0, middle = count, high = count * 2; i < count; i++, middle++, high++) {
          const zigzag = planes[i] | planes[middle] << 8 | planes[high] << 16;
          previous += zigzag >>> 1 ^ -(zigzag & 1);
          output[i] = previous;
        }
        return output;
      };
      exports.readDifferences = readDifferences;
      var Utf8Reader = class {
        constructor(bytes) {
          this.bytes = bytes;
          const NodeBuffer = globalThis.Buffer;
          if (NodeBuffer !== void 0 && typeof NodeBuffer.from === "function") {
            this.nodeBuffer = NodeBuffer.from(bytes.buffer, bytes.byteOffset, bytes.byteLength);
          } else {
            this.decoder = new TextDecoder("utf-8");
          }
        }
        decode(start, end) {
          if (this.nodeBuffer)
            return this.nodeBuffer.toString("utf8", start, end);
          return this.decoder.decode(this.bytes.subarray(start, end));
        }
        /** The string that starts at `start` and ends before the next NUL */
        decodeUntilNul(start) {
          let end = this.bytes.indexOf(0, start);
          if (end === -1)
            end = this.bytes.length;
          return end <= start ? "" : this.decode(start, end);
        }
      };
      exports.Utf8Reader = Utf8Reader;
    }
  });

  // node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/analyzer/loader/unknownWords.js
  var require_unknownWords = __commonJS({
    "node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/analyzer/loader/unknownWords.js"(exports) {
      "use strict";
      Object.defineProperty(exports, "__esModule", { value: true });
      exports.readTargetMap = readTargetMap;
      exports.readEntries = readEntries;
      exports.readUnknownWords = readUnknownWords;
      var bytes_1 = require_bytes();
      function readTargetMap(bytes) {
        let maxKey = -1;
        let total = 0;
        for (let position = 4; position + 1 <= bytes.length; ) {
          const key = (0, bytes_1.readInt32)(bytes, position);
          const size = (0, bytes_1.readInt32)(bytes, position + 4);
          position += 8 + size * 4;
          if (key > maxKey)
            maxKey = key;
          total += size;
        }
        const offsets = new Int32Array(maxKey + 2);
        for (let position = 4; position + 1 <= bytes.length; ) {
          const key = (0, bytes_1.readInt32)(bytes, position);
          const size = (0, bytes_1.readInt32)(bytes, position + 4);
          offsets[key + 1] += size;
          position += 8 + size * 4;
        }
        for (let i = 1; i < offsets.length; i++)
          offsets[i] += offsets[i - 1];
        const entries = new Int32Array(total);
        const filled = new Int32Array(maxKey + 1);
        for (let position = 4; position + 1 <= bytes.length; ) {
          const key = (0, bytes_1.readInt32)(bytes, position);
          const size = (0, bytes_1.readInt32)(bytes, position + 4);
          position += 8;
          for (let i = 0; i < size; i++) {
            entries[offsets[key] + filled[key]++] = (0, bytes_1.readInt32)(bytes, position) / 10;
            position += 4;
          }
        }
        return { offsets, entries };
      }
      function readEntries(bytes) {
        const count = Math.floor(bytes.length / 10);
        const left = new Int16Array(count);
        const right = new Int16Array(count);
        const cost = new Int16Array(count);
        const featurePositions = new Int32Array(count);
        for (let i = 0, o = 0; i < count; i++, o += 10) {
          left[i] = (0, bytes_1.readInt16)(bytes, o);
          right[i] = (0, bytes_1.readInt16)(bytes, o + 2);
          cost[i] = (0, bytes_1.readInt16)(bytes, o + 4);
          featurePositions[i] = (0, bytes_1.readInt32)(bytes, o + 6);
        }
        return { left, right, cost, featurePositions };
      }
      function readUnknownWords(unk, unkPos, unkMap, unkChar, unkInvoke) {
        const { left, right, cost, featurePositions } = readEntries(unk);
        const { offsets, entries } = readTargetMap(unkMap);
        const strings = new bytes_1.Utf8Reader(unkPos);
        const unknownFeatures = [];
        for (let i = 0; i < entries.length; i++) {
          const entry = entries[i];
          unknownFeatures[entry] = strings.decodeUntilNul(featurePositions[entry]).split(",").slice(1, 8);
        }
        const invoke = [];
        const grouping = [];
        let defaultClass = 0;
        let foundDefault = false;
        const names = new bytes_1.Utf8Reader(unkInvoke);
        for (let position = 0; position + 1 < unkInvoke.length; ) {
          const classId = invoke.length;
          invoke.push(unkInvoke[position]);
          grouping.push(unkInvoke[position + 1]);
          position += 6;
          let end = unkInvoke.indexOf(0, position);
          if (end === -1)
            end = unkInvoke.length;
          if (!foundDefault && names.decode(position, end) === "DEFAULT") {
            defaultClass = classId;
            foundDefault = true;
          }
          position = end + 1;
        }
        const charClass = new Uint8Array(65536).fill(defaultClass);
        charClass.set(unkChar.subarray(0, 65536));
        charClass.fill(defaultClass, 55296, 56320);
        const classOffsets = new Int32Array(257).fill(entries.length);
        classOffsets.set(offsets.subarray(0, 257));
        const classInvoke = new Uint8Array(256);
        classInvoke.set(invoke.slice(0, 256));
        const classGrouping = new Uint8Array(256);
        classGrouping.set(grouping.slice(0, 256));
        return {
          classOffsets,
          classEntries: entries,
          unknown: { left, right, cost },
          unknownFeatures,
          charClass,
          classInvoke,
          classGrouping
        };
      }
    }
  });

  // node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/analyzer/loader/kuromojiFormat.js
  var require_kuromojiFormat = __commonJS({
    "node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/analyzer/loader/kuromojiFormat.js"(exports) {
      "use strict";
      Object.defineProperty(exports, "__esModule", { value: true });
      exports.KUROMOJI_FILES = void 0;
      exports.loadKuromojiDictionary = loadKuromojiDictionary;
      var DoubleArrayTrie_1 = require_DoubleArrayTrie();
      var bytes_1 = require_bytes();
      var unknownWords_1 = require_unknownWords();
      exports.KUROMOJI_FILES = [
        "base.dat.gz",
        "check.dat.gz",
        "tid.dat.gz",
        "tid_pos.dat.gz",
        "tid_map.dat.gz",
        "cc.dat.gz",
        "unk.dat.gz",
        "unk_pos.dat.gz",
        "unk_map.dat.gz",
        "unk_char.dat.gz",
        "unk_compat.dat.gz",
        "unk_invoke.dat.gz"
      ];
      var KuromojiFeatures = class {
        constructor(featurePositions, features) {
          this.featurePositions = featurePositions;
          this.cache = [];
          this.strings = new bytes_1.Utf8Reader(features);
        }
        token(entry, position) {
          let features = this.cache[entry];
          if (features === void 0) {
            features = this.strings.decodeUntilNul(this.featurePositions[entry]).split(",");
            this.cache[entry] = features;
          }
          return {
            word_id: entry * 10,
            word_type: "KNOWN",
            word_position: position,
            surface_form: features[0],
            pos: features[1],
            pos_detail_1: features[2],
            pos_detail_2: features[3],
            pos_detail_3: features[4],
            conjugated_type: features[5],
            conjugated_form: features[6],
            basic_form: features[7],
            reading: features[8],
            pronunciation: features[9]
          };
        }
      };
      var join = (directory, file) => directory.endsWith("/") ? directory + file : directory + "/" + file;
      var isGzip = (bytes) => bytes.length >= 2 && bytes[0] === 31 && bytes[1] === 139;
      async function loadKuromojiDictionary(directory, platform) {
        const files = await Promise.all(exports.KUROMOJI_FILES.map(async (name) => {
          const bytes = await platform.read(join(directory, name));
          return isGzip(bytes) ? platform.gunzip(bytes) : bytes;
        }));
        const [base, check, tid, tidPos, tidMap, cc, unk, unkPos, unkMap, unkChar, , unkInvoke] = files;
        const { left, right, cost, featurePositions } = (0, unknownWords_1.readEntries)(tid);
        const { offsets, entries } = (0, unknownWords_1.readTargetMap)(tidMap);
        return {
          trie: new DoubleArrayTrie_1.DoubleArrayTrie((0, bytes_1.toInt32Array)(base), (0, bytes_1.toInt32Array)(check)),
          wordOffsets: offsets,
          wordEntries: entries,
          known: { left, right, cost },
          knownFeatures: new KuromojiFeatures(featurePositions, tidPos),
          connectionCosts: (0, bytes_1.toInt16Array)(cc),
          ...(0, unknownWords_1.readUnknownWords)(unk, unkPos, unkMap, unkChar, unkInvoke),
          versions: null
        };
      }
    }
  });

  // node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/analyzer/BitSet.js
  var require_BitSet = __commonJS({
    "node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/analyzer/BitSet.js"(exports) {
      "use strict";
      Object.defineProperty(exports, "__esModule", { value: true });
      exports.BitSet = exports.countBits = void 0;
      var countBits = (bits) => {
        bits = bits - (bits >>> 1 & 1431655765);
        bits = (bits & 858993459) + (bits >>> 2 & 858993459);
        return Math.imul(bits + (bits >>> 4) & 252645135, 16843009) >>> 24;
      };
      exports.countBits = countBits;
      var BitSet = class {
        /**
         * @param bytes 8 numbers per byte, the lowest bit first
         * @param length the set has numbers below `length` only
         */
        constructor(bytes, length) {
          const groups = length + 31 >> 5;
          const bits = new Int32Array(groups);
          const before = new Int32Array(groups);
          let size = 0;
          for (let group = 0, byte = 0; group < groups; group++, byte += 4) {
            const value = bytes[byte] | bytes[byte + 1] << 8 | bytes[byte + 2] << 16 | bytes[byte + 3] << 24;
            bits[group] = value;
            before[group] = size;
            size += (0, exports.countBits)(value);
          }
          this.bits = bits;
          this.before = before;
          this.size = size;
        }
        has(i) {
          return (this.bits[i >> 5] & 1 << (i & 31)) !== 0;
        }
        countBelow(i) {
          return this.before[i >> 5] + (0, exports.countBits)(this.bits[i >> 5] & (1 << (i & 31)) - 1);
        }
      };
      exports.BitSet = BitSet;
    }
  });

  // node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/analyzer/CharTrie.js
  var require_CharTrie = __commonJS({
    "node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/analyzer/CharTrie.js"(exports) {
      "use strict";
      Object.defineProperty(exports, "__esModule", { value: true });
      exports.CharTrie = void 0;
      var BitSet_1 = require_BitSet();
      var CharTrie = class {
        /**
         * @param chars character of each node
         * @param childStart first child of each node, and after the last node the end of its children
         * @param endBits bit set of the nodes where a word ends
         */
        constructor(chars, childStart, endBits) {
          this.chars = chars;
          this.childStart = childStart;
          const n = chars.length;
          this.ends = new BitSet_1.BitSet(endBits, n);
          this.size = this.ends.size;
          const rootChild = new Int32Array(65536).fill(-1);
          for (let i = childStart[0]; i < childStart[1]; i++)
            rootChild[chars[i]] = i;
          this.rootChild = rootChild;
        }
        commonPrefixMatches(text, start, out) {
          const length = text.length;
          const { chars, childStart } = this;
          const ends = this.ends.bits;
          const endsBefore = this.ends.before;
          const limit = out.length >> 1;
          let node = this.rootChild[text.charCodeAt(start)];
          let i = start + 1;
          let found = 0;
          while (node !== -1) {
            const bits = ends[node >> 5];
            const bit = 1 << (node & 31);
            if ((bits & bit) !== 0 && found < limit) {
              out[found * 2] = endsBefore[node >> 5] + (0, BitSet_1.countBits)(bits & bit - 1);
              out[found * 2 + 1] = i;
              found++;
            }
            if (i >= length)
              break;
            const code = text.charCodeAt(i++);
            let low = childStart[node];
            let high = childStart[node + 1] - 1;
            node = -1;
            while (low <= high) {
              const middle = low + high >> 1;
              const char = chars[middle];
              if (char < code)
                low = middle + 1;
              else if (char > code)
                high = middle - 1;
              else {
                node = middle;
                break;
              }
            }
          }
          return found;
        }
      };
      exports.CharTrie = CharTrie;
    }
  });

  // node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/analyzer/loader/kuromojinFormat.js
  var require_kuromojinFormat = __commonJS({
    "node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/analyzer/loader/kuromojinFormat.js"(exports) {
      "use strict";
      Object.defineProperty(exports, "__esModule", { value: true });
      exports.STRING_ESCAPE = exports.STRING_BASE = exports.START_LENGTH = exports.FORMAT_VERSION = exports.SIGNATURE = void 0;
      exports.readKuromojinDictionary = readKuromojinDictionary;
      var BitSet_1 = require_BitSet();
      var CharTrie_1 = require_CharTrie();
      var bytes_1 = require_bytes();
      var unknownWords_1 = require_unknownWords();
      exports.SIGNATURE = "KMJD";
      exports.FORMAT_VERSION = 1;
      exports.START_LENGTH = 12;
      exports.STRING_BASE = 12448;
      exports.STRING_ESCAPE = 255;
      var DECODED_BITS = 14;
      var DECODED_STRINGS = 1 << DECODED_BITS;
      var DECODED_SHIFT = 32 - DECODED_BITS;
      var KuromojinFeatures = class {
        /**
         * @param combinationOf entry -> its combination
         * @param readings entry -> position of its reading in `strings`
         * @param withBaseForm the entries whose base form differs from the word as written
         * @param baseForms position of the base form in `strings`, for the entries of `withBaseForm` in their order
         * @param withPronunciation the entries whose pronunciation differs from the reading
         * @param pronunciations position of the pronunciation in `strings`, for the entries of `withPronunciation`
         * @param combinationStrings the combinations as UTF-8, each ended by NUL
         * @param strings the strings. A character is one byte for the katakana block and the characters after it,
         *   or STRING_ESCAPE and its two bytes. NUL ends a string.
         */
        constructor(combinationOf, readings, withBaseForm, baseForms, withPronunciation, pronunciations, combinationStrings, strings) {
          this.combinationOf = combinationOf;
          this.readings = readings;
          this.withBaseForm = withBaseForm;
          this.baseForms = baseForms;
          this.withPronunciation = withPronunciation;
          this.pronunciations = pronunciations;
          this.strings = strings;
          this.decodedPositions = new Int32Array(DECODED_STRINGS).fill(-1);
          this.decoded = new Array(DECODED_STRINGS).fill("");
          this.combinations = new TextDecoder("utf-8").decode(combinationStrings).split("\0").map((combination) => combination.split(","));
        }
        string(position) {
          const slot = Math.imul(position, 2654435761) >>> DECODED_SHIFT;
          if (this.decodedPositions[slot] === position)
            return this.decoded[slot];
          const strings = this.strings;
          const codes = [];
          for (let p = position, byte = strings[p]; byte !== 0; byte = strings[++p]) {
            if (byte === exports.STRING_ESCAPE) {
              codes.push(strings[p + 1] | strings[p + 2] << 8);
              p += 2;
            } else {
              codes.push(exports.STRING_BASE + byte);
            }
          }
          const value = String.fromCharCode.apply(null, codes);
          this.decodedPositions[slot] = position;
          this.decoded[slot] = value;
          return value;
        }
        token(entry, position, surface) {
          const combination = this.combinations[this.combinationOf[entry]];
          const reading = this.string(this.readings[entry]);
          const { withBaseForm, withPronunciation } = this;
          return {
            word_id: entry * 10,
            word_type: "KNOWN",
            word_position: position,
            surface_form: surface,
            pos: combination[0],
            pos_detail_1: combination[1],
            pos_detail_2: combination[2],
            pos_detail_3: combination[3],
            conjugated_type: combination[4],
            conjugated_form: combination[5],
            basic_form: withBaseForm.has(entry) ? this.string(this.baseForms[withBaseForm.countBelow(entry)]) : surface,
            reading,
            pronunciation: withPronunciation.has(entry) ? this.string(this.pronunciations[withPronunciation.countBelow(entry)]) : reading
          };
        }
      };
      function readConnectionCosts(planes) {
        const count = planes.length >> 1;
        const output = new Int16Array(count);
        const first = Math.min(3, count);
        for (let i = 0; i < first; i++)
          output[i] = planes[i] | planes[count + i] << 8;
        let cost = count > 2 ? output[2] : 0;
        for (let i = 3; i < count; i++) {
          cost = cost + (planes[i] | planes[count + i] << 8) | 0;
          output[i] = cost;
        }
        return output;
      }
      async function readKuromojinDictionary(file, path, platform) {
        if (file.length < exports.START_LENGTH || String.fromCharCode(file[0], file[1], file[2], file[3]) !== exports.SIGNATURE) {
          throw new Error(`${path} is not a dictionary of kuromojin.`);
        }
        const view = new DataView(file.buffer, file.byteOffset, file.byteLength);
        const formatVersion = view.getUint32(4, true);
        if (formatVersion !== exports.FORMAT_VERSION) {
          throw new Error(`${path} is a dictionary of kuromojin in the format version ${formatVersion}, but this kuromojin reads the format version ${exports.FORMAT_VERSION}.`);
        }
        const dataStart = exports.START_LENGTH + view.getUint32(8, true);
        const table = JSON.parse(new TextDecoder().decode(file.subarray(exports.START_LENGTH, dataStart)));
        const parts = /* @__PURE__ */ new Map();
        for (const { name, offset, length, rawLength } of table.parts) {
          const data = file.subarray(dataStart + offset, dataStart + offset + length);
          const part2 = platform.gunzip(data, rawLength);
          part2.catch(() => {
          });
          parts.set(name, part2);
        }
        const part = (name) => {
          const data = parts.get(name);
          if (!data)
            throw new Error(`${path} does not have the part "${name}" of a dictionary of kuromojin.`);
          return data;
        };
        const unknownWords = (0, unknownWords_1.readUnknownWords)(await part("unknown_entries"), await part("unknown_features"), await part("unknown_map"), await part("unknown_chars"), await part("unknown_classes"));
        const trie = new CharTrie_1.CharTrie((0, bytes_1.toUint16Array)(await part("trie_chars")), (0, bytes_1.readDifferences)(await part("trie_children")), await part("trie_ends"));
        const wordOffsets = (0, bytes_1.readDifferences)(await part("word_offsets"));
        const wordEntries = (0, bytes_1.readDifferences)(await part("word_entries"));
        const left = (0, bytes_1.toInt16Array)(await part("left_ids"));
        const right = parts.has("right_ids") ? (0, bytes_1.toInt16Array)(await part("right_ids")) : left;
        const cost = (0, bytes_1.toInt16Array)(await part("word_costs"));
        const entryCount = left.length;
        const withBaseForm = new BitSet_1.BitSet(await part("with_base_form"), entryCount);
        const withPronunciation = new BitSet_1.BitSet(await part("with_pronunciation"), entryCount);
        const features = new KuromojinFeatures((0, bytes_1.toUint16Array)(await part("combinations")), (0, bytes_1.readDifferences)(await part("readings")), withBaseForm, (0, bytes_1.readDifferences)(await part("base_forms")), withPronunciation, (0, bytes_1.readDifferences)(await part("pronunciations")), await part("combination_strings"), await part("strings"));
        const connectionCosts = readConnectionCosts(await part("connection_costs"));
        const versions = table.versions.map((version) => ({
          date: version.date,
          entryCount: version.entries,
          removed: version.removed
        }));
        return {
          trie,
          wordOffsets,
          wordEntries,
          known: { left, right, cost },
          knownFeatures: features,
          connectionCosts,
          ...unknownWords,
          versions
        };
      }
    }
  });

  // (disabled):fs
  var require_fs = __commonJS({
    "(disabled):fs"() {
    }
  });

  // (disabled):zlib
  var require_zlib = __commonJS({
    "(disabled):zlib"() {
    }
  });

  // node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/analyzer/loader/platform.js
  var require_platform = __commonJS({
    "node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/analyzer/loader/platform.js"(exports) {
      "use strict";
      Object.defineProperty(exports, "__esModule", { value: true });
      exports.browserPlatform = exports.getPlatform = exports.isNode = void 0;
      var isNode = () => typeof process !== "undefined" && process.versions != null && typeof process.versions.node === "string";
      exports.isNode = isNode;
      var nodePlatform = () => {
        const fs = require_fs();
        const zlib = require_zlib();
        return {
          read: (path) => fs.promises.readFile(path),
          gunzip: (data, rawLength) => new Promise((resolve, reject) => {
            const options = rawLength !== void 0 ? { chunkSize: Math.max(1024, rawLength) } : {};
            zlib.gunzip(data, options, (error, result) => error ? reject(error) : resolve(result));
          })
        };
      };
      var browserPlatform = {
        read: async (url) => {
          const response = await fetch(url);
          if (!response.ok) {
            throw new Error(`Failed to load the dictionary file ${url}: ${response.status} ${response.statusText}`);
          }
          return new Uint8Array(await response.arrayBuffer());
        },
        gunzip: async (data) => {
          if (typeof DecompressionStream === "undefined") {
            throw new Error("kuromojin needs DecompressionStream to load the dictionary in this environment.");
          }
          const stream = new Blob([data]).stream().pipeThrough(new DecompressionStream("gzip"));
          return new Uint8Array(await new Response(stream).arrayBuffer());
        }
      };
      exports.browserPlatform = browserPlatform;
      var getPlatform = () => (0, exports.isNode)() ? nodePlatform() : browserPlatform;
      exports.getPlatform = getPlatform;
    }
  });

  // node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/analyzer/loader/loadDictionary.js
  var require_loadDictionary = __commonJS({
    "node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/analyzer/loader/loadDictionary.js"(exports) {
      "use strict";
      Object.defineProperty(exports, "__esModule", { value: true });
      exports.loadDictionary = loadDictionary;
      var kuromojiFormat_1 = require_kuromojiFormat();
      var kuromojinFormat_1 = require_kuromojinFormat();
      var platform_1 = require_platform();
      async function loadDictionary(dictionaryPath, platform = (0, platform_1.getPlatform)()) {
        if (dictionaryPath.endsWith(".dict")) {
          return (0, kuromojinFormat_1.readKuromojinDictionary)(await platform.read(dictionaryPath), dictionaryPath, platform);
        }
        return (0, kuromojiFormat_1.loadKuromojiDictionary)(dictionaryPath, platform);
      }
    }
  });

  // node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/defaultDictionaryPath.browser.mjs
  var defaultDictionaryPath_browser_exports = {};
  __export(defaultDictionaryPath_browser_exports, {
    defaultDictionaryPath: () => defaultDictionaryPath
  });
  var import_meta, dictionaryUrl, defaultDictionaryPath;
  var init_defaultDictionaryPath_browser = __esm({
    "node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/defaultDictionaryPath.browser.mjs"() {
      import_meta = {};
      dictionaryUrl = (() => {
        try {
          return new URL("../dict/kuromojin.dict", import_meta.url).href;
        } catch (_a) {
          return void 0;
        }
      })();
      defaultDictionaryPath = () => dictionaryUrl;
    }
  });

  // node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/LeastRecentlyUsedMap.js
  var require_LeastRecentlyUsedMap = __commonJS({
    "node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/LeastRecentlyUsedMap.js"(exports) {
      "use strict";
      Object.defineProperty(exports, "__esModule", { value: true });
      exports.LeastRecentlyUsedMap = void 0;
      var LeastRecentlyUsedMap = class {
        constructor(limit) {
          this.limit = limit;
          this.map = /* @__PURE__ */ new Map();
          this.oldest = void 0;
          this.newest = void 0;
        }
        get(key) {
          const entry = this.map.get(key);
          if (entry === void 0)
            return void 0;
          this.markAsUsed(entry);
          return entry.value;
        }
        set(key, value) {
          const entry = this.map.get(key);
          if (entry !== void 0) {
            entry.value = value;
            this.markAsUsed(entry);
            return;
          }
          const added = { key, value, older: this.newest, newer: void 0 };
          if (this.newest === void 0) {
            this.oldest = added;
          } else {
            this.newest.newer = added;
          }
          this.newest = added;
          this.map.set(key, added);
          if (this.map.size > this.limit) {
            const removed = this.oldest;
            this.oldest = removed.newer;
            this.oldest.older = void 0;
            this.map.delete(removed.key);
          }
        }
        markAsUsed(entry) {
          if (entry === this.newest)
            return;
          const newer = entry.newer;
          newer.older = entry.older;
          if (entry.older === void 0) {
            this.oldest = newer;
          } else {
            entry.older.newer = newer;
          }
          entry.older = this.newest;
          entry.newer = void 0;
          this.newest.newer = entry;
          this.newest = entry;
        }
      };
      exports.LeastRecentlyUsedMap = LeastRecentlyUsedMap;
    }
  });

  // node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/kuromojin.js
  var require_kuromojin = __commonJS({
    "node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/kuromojin.js"(exports) {
      "use strict";
      Object.defineProperty(exports, "__esModule", { value: true });
      exports.getTokenizer = getTokenizer;
      exports.tokenize = tokenize;
      var Analyzer_1 = require_Analyzer();
      var DictionaryVersions_1 = require_DictionaryVersions();
      var loadDictionary_1 = require_loadDictionary();
      var defaultDictionaryPath_1 = (init_defaultDictionaryPath_browser(), __toCommonJS(defaultDictionaryPath_browser_exports));
      var LeastRecentlyUsedMap_1 = require_LeastRecentlyUsedMap();
      var getDictionaryPath = (options) => {
        if (options && typeof options.dicPath === "string") {
          return options.dicPath;
        }
        if (typeof process !== "undefined" && typeof process.env === "object" && process.env.KUROMOJIN_DIC_PATH) {
          return process.env.KUROMOJIN_DIC_PATH;
        }
        const kuromojinGlobal = globalThis.kuromojin;
        if (typeof kuromojinGlobal === "object" && kuromojinGlobal !== null && typeof kuromojinGlobal.dicPath === "string") {
          return kuromojinGlobal.dicPath;
        }
        const packageDictionaryPath = (0, defaultDictionaryPath_1.defaultDictionaryPath)();
        if (packageDictionaryPath !== void 0) {
          return packageDictionaryPath;
        }
        throw new Error("kuromojin needs a dictionary path in a browser: pass `dicPath` or set `globalThis.kuromojin.dicPath` to the URL of the dictionary. A bundler that supports `new URL(path, import.meta.url)`, such as Vite or webpack, gives it by default.");
      };
      var LoadedDictionary = class {
        constructor(dictionary) {
          var _a;
          this.dictionary = dictionary;
          this.tokenizers = /* @__PURE__ */ new Map();
          this.rememberingTokenizers = /* @__PURE__ */ new Map();
          this.analyzer = new Analyzer_1.Analyzer(dictionary);
          this.versionDates = new Set(((_a = dictionary.versions) !== null && _a !== void 0 ? _a : []).map((version) => version.date));
          this.defaultVersion = dictionary.versions !== null ? dictionary.versions[0].date : "";
          this.tokenizers.set(this.defaultVersion, this.createTokenizer((0, DictionaryVersions_1.createDefaultView)(dictionary)));
        }
        createTokenizer(view) {
          const analyzer = this.analyzer;
          return {
            tokenize(text) {
              const tokens = [];
              const sentences = (0, Analyzer_1.splitByPunctuation)(text);
              for (let i = 0; i < sentences.length; i++) {
                analyzer.analyze(sentences[i], tokens, view);
              }
              return tokens;
            },
            tokenizeForSentence(text) {
              return analyzer.analyze(text, [], view);
            }
          };
        }
        /**
         * The date of the version of a call.
         * It throws when `dictionaryVersion` is not the date of a version of this dictionary.
         */
        resolveVersion(dictionaryVersion) {
          if (dictionaryVersion === void 0)
            return this.defaultVersion;
          if (this.versionDates.has(dictionaryVersion))
            return dictionaryVersion;
          throw (0, DictionaryVersions_1.dictionaryVersionError)(dictionaryVersion, this.dictionary.versions);
        }
        /**
         * The tokenizer of a version that reuses the remembered tokens. `version` is a date that resolveVersion returned.
         */
        rememberingTokenizerOf(version) {
          let tokenizer = this.rememberingTokenizers.get(version);
          if (tokenizer === void 0) {
            const analyzing = this.tokenizerOf(version);
            tokenizer = {
              tokenize(text) {
                return remember(splitTokenizeCacheMap, text, version, analyzing.tokenize);
              },
              tokenizeForSentence(text) {
                return remember(tokenizeCacheMap, text, version, analyzing.tokenizeForSentence);
              }
            };
            this.rememberingTokenizers.set(version, tokenizer);
          }
          return tokenizer;
        }
        /**
         * The tokenizer of a version that analyzes every text. `version` is a date that resolveVersion returned.
         */
        tokenizerOf(version) {
          let tokenizer = this.tokenizers.get(version);
          if (tokenizer === void 0) {
            const versions = this.dictionary.versions;
            tokenizer = this.createTokenizer((0, DictionaryVersions_1.createDictionaryView)(this.dictionary, versions, version));
            this.tokenizers.set(version, tokenizer);
          }
          return tokenizer;
        }
      };
      var loaded = null;
      var loading = null;
      var tokenizeCacheMap = new LeastRecentlyUsedMap_1.LeastRecentlyUsedMap(1e3);
      var splitTokenizeCacheMap = new LeastRecentlyUsedMap_1.LeastRecentlyUsedMap(1e3);
      var remember = (cacheMap, text, version, analyze) => {
        const first = cacheMap.get(text);
        for (let remembered = first; remembered !== void 0; remembered = remembered.other) {
          if (remembered.version === version)
            return remembered.tokens;
        }
        const tokens = analyze(text);
        cacheMap.set(text, { version, tokens, other: first });
        return tokens;
      };
      var load = (options) => {
        if (loading === null) {
          loading = new Promise((resolve) => resolve(getDictionaryPath(options))).then((dictionaryPath) => (0, loadDictionary_1.loadDictionary)(dictionaryPath)).then((dictionary) => {
            loaded = new LoadedDictionary(dictionary);
            return loaded;
          });
        }
        return loading;
      };
      var versionOf = (dictionary, options) => options === void 0 || options.dictionaryVersion === void 0 ? dictionary.defaultVersion : dictionary.resolveVersion(options.dictionaryVersion);
      var selectTokenizer = (dictionary, options) => {
        const version = versionOf(dictionary, options);
        if (options !== void 0 && options.noCacheTokenize) {
          return dictionary.tokenizerOf(version);
        }
        return dictionary.rememberingTokenizerOf(version);
      };
      var tokenizeWith = (dictionary, text, options) => {
        const version = versionOf(dictionary, options);
        const tokenizer = dictionary.tokenizerOf(version);
        if (options !== void 0 && options.noCacheTokenize) {
          return tokenizer.tokenizeForSentence(text);
        }
        return remember(tokenizeCacheMap, text, version, tokenizer.tokenizeForSentence);
      };
      function getTokenizer(options) {
        if (loaded !== null) {
          try {
            return Promise.resolve(selectTokenizer(loaded, options));
          } catch (error) {
            return Promise.reject(error);
          }
        }
        return load(options).then((dictionary) => selectTokenizer(dictionary, options));
      }
      function tokenize(text, options) {
        if (loaded !== null) {
          try {
            return Promise.resolve(tokenizeWith(loaded, text, options));
          } catch (error) {
            return Promise.reject(error);
          }
        }
        return load(options).then((dictionary) => tokenizeWith(dictionary, text, options));
      }
    }
  });

  // node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/index.js
  var require_lib = __commonJS({
    "node_modules/.pnpm/kuromojin@3.1.0/node_modules/kuromojin/lib/index.js"(exports) {
      Object.defineProperty(exports, "__esModule", { value: true });
      exports.tokenize = exports.getTokenizer = void 0;
      var kuromojin_1 = require_kuromojin();
      Object.defineProperty(exports, "getTokenizer", { enumerable: true, get: function() {
        return kuromojin_1.getTokenizer;
      } });
      Object.defineProperty(exports, "tokenize", { enumerable: true, get: function() {
        return kuromojin_1.tokenize;
      } });
    }
  });
  return require_lib();
})();
