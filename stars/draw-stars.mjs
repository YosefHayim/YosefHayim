// Counts the GitHub stars and draws images/stars-light.svg and images/stars-dark.svg.
// The workflow .github/workflows/count-stars.yml runs it every day.
import { readFileSync, writeFileSync } from 'node:fs'

const REPOSITORIES_ADDRESS =
  'https://api.github.com/users/YosefHayim/repos?type=owner&per_page=100'

const themes = {
  light: { card: '#f3f2f0', ink: '#17213a', text: '#5a6070' },
  dark: { card: '#171d29', ink: '#f3f2f0', text: '#a9b0bf' },
}

const CARD_WIDTH = 836
const WORDS_WIDTH = 215

const DIGIT_WIDTH = 70
const DIGIT_HEIGHT = 140
const NUMBER_START = 268
const NUMBER_BASELINE = 143

// star-turning.webp holds half a turn of the 3D star, side by side.
const FRAMES_IN_HALF_TURN = 36
const FRAME_SIZE = 200

const COUNT_SECONDS = 2.8
const REPEAT_SECONDS = 14
const REPEAT_STARTS_AT = 0.8

const stars = [
  { x: 124, y: 100, size: 176, delay: 0 },
  { x: 222, y: 156, size: 62, delay: 0.15 },
  { x: 38, y: 40, size: 46, delay: 0.3 },
]

async function fetchRepositories() {
  const headers = { accept: 'application/vnd.github+json' }

  if (process.env.GITHUB_TOKEN) {
    headers.authorization = `Bearer ${process.env.GITHUB_TOKEN}`
  }

  const response = await fetch(REPOSITORIES_ADDRESS, { headers })

  if (response.ok == false) {
    throw new Error(`GitHub did not send the repositories: ${response.status}`)
  }

  return response.json()
}

function countStars(repositories) {
  const ownRepositories = repositories.filter(function isOwnWork(repository) {
    return repository.fork == false
  })
  const mostStarred = ownRepositories.toSorted(function byStars(first, second) {
    return second.stargazers_count - first.stargazers_count
  })[0]

  let total = 0

  for (const repository of ownRepositories) {
    total += repository.stargazers_count
  }

  return {
    total,
    favourite: mostStarred.name,
    favouriteStars: mostStarred.stargazers_count,
  }
}

function readAsText(fileName) {
  const file = readFileSync(new URL(fileName, import.meta.url))

  return file.toString('base64')
}

function slowDown(share) {
  return 1 - (1 - share) ** 3
}

function speedUpThenSlowDown(share) {
  return (1 - Math.cos(share * Math.PI)) / 2
}

// Shows one frame after the other. The pace decides when each frame has its turn.
function listFrameChanges({ halfTurns, pace, startShare }) {
  const stepCount = 200
  const changes = []
  let shownFrame = -1

  for (const step of Array(stepCount + 1).keys()) {
    const share = step / stepCount
    const frame = Math.round(pace(share) * halfTurns * FRAMES_IN_HALF_TURN)

    if (frame != shownFrame) {
      const time = (startShare + share * (1 - startShare)) * 100
      const left = (frame % FRAMES_IN_HALF_TURN) * FRAME_SIZE

      changes.push(`${time.toFixed(2)}%{transform:translateX(${-left}px)}`)
      shownFrame = frame
    }
  }

  return changes.join('')
}

// Every column turns a full round more than the one before it, like a mileage counter.
function listDigits(total) {
  return [...String(total)].map(function toColumn(digit, position) {
    return {
      x: NUMBER_START + DIGIT_WIDTH * (position + 0.5),
      row: position * 10 + Number(digit),
      name: `digit-${position}`,
      delay: 0.2 + position * 0.12,
    }
  })
}

function animateDigit({ name, row, delay }) {
  const shown = `translateY(${-row * DIGIT_HEIGHT}px)`
  const oneRoundLater = `translateY(${-(row + 10) * DIGIT_HEIGHT}px)`

  return `.${name}{transform:${shown};animation:${name}-count ${COUNT_SECONDS}s ${delay}s cubic-bezier(.16,1,.3,1) backwards,${name}-again ${REPEAT_SECONDS}s ${COUNT_SECONDS + delay}s cubic-bezier(.6,0,.15,1) infinite}
@keyframes ${name}-count{from{transform:translateY(0)}}
@keyframes ${name}-again{0%,${REPEAT_STARTS_AT * 100}%{transform:${shown}}100%{transform:${oneRoundLater}}}`
}

function drawDigit({ x, row, name }, theme) {
  const rowNumbers = [...Array(row + 11).keys()]
  const digits = rowNumbers.map(function toDigit(rowNumber) {
    const y = NUMBER_BASELINE + rowNumber * DIGIT_HEIGHT

    return `<tspan x="${x}" y="${y}">${rowNumber % 10}</tspan>`
  })

  return `<text class="${name}" font-size="128" font-weight="600" text-anchor="middle" fill="${theme.ink}">${digits.join('')}</text>`
}

function drawStar({ x, y, size, delay }) {
  const left = x - size / 2
  const top = y - size / 2

  return `<g class="arrive" style="transform-origin:${x}px ${y}px;animation-delay:${delay}s"><svg x="${left}" y="${top}" width="${size}" height="${size}" viewBox="0 0 ${FRAME_SIZE} ${FRAME_SIZE}"><use class="turn" href="#star" style="animation-delay:${delay}s,${COUNT_SECONDS + delay}s"/></svg></g>`
}

function drawPicture({ total, favourite, favouriteStars }, theme) {
  const digits = listDigits(total)
  const wordsStart = NUMBER_START + digits.length * DIGIT_WIDTH + 30
  const spaceLeftOver = CARD_WIDTH - (wordsStart + WORDS_WIDTH)
  const moveToMiddle = spaceLeftOver / 2

  const digitPictures = digits.map(function drawInTheme(digit) {
    return drawDigit(digit, theme)
  })
  const countingTurn = listFrameChanges({ halfTurns: 4, pace: slowDown, startShare: 0 })
  const repeatedTurn = listFrameChanges({
    halfTurns: 2,
    pace: speedUpThenSlowDown,
    startShare: REPEAT_STARTS_AT,
  })

  return `<svg xmlns="http://www.w3.org/2000/svg" width="846" height="210" viewBox="-5 -5 846 210" fill="none" role="img" aria-label="${total} GitHub stars">
<style>
@font-face{font-family:Assistant;src:url(data:font/woff2;base64,${readAsText('assistant.woff2')}) format("woff2");font-weight:200 800}
text{font-family:Assistant,system-ui,sans-serif}
${digits.map(animateDigit).join('\n')}
.turn{animation:count-turn ${COUNT_SECONDS}s step-end backwards,turn-again ${REPEAT_SECONDS}s step-end infinite}
@keyframes count-turn{${countingTurn}}
@keyframes turn-again{0%{transform:none}${repeatedTurn}}
.arrive{animation:arrive .7s cubic-bezier(.34,1.5,.64,1) backwards}
@keyframes arrive{from{opacity:0;transform:scale(.2)}}
@media (prefers-reduced-motion:reduce){*{animation:none!important}}
</style>
<defs>
<image id="star" href="data:image/webp;base64,${readAsText('star-turning.webp')}" width="${FRAMES_IN_HALF_TURN * FRAME_SIZE}" height="${FRAME_SIZE}"/>
<linearGradient id="fade" x1="0" y1="0" x2="0" y2="1"><stop offset=".08" stop-color="#fff" stop-opacity="0"/><stop offset=".26" stop-color="#fff"/><stop offset=".74" stop-color="#fff"/><stop offset=".92" stop-color="#fff" stop-opacity="0"/></linearGradient>
<mask id="window" maskUnits="userSpaceOnUse" x="0" y="0" width="836" height="200"><rect width="836" height="200" fill="url(#fade)"/></mask>
</defs>
<rect width="${CARD_WIDTH}" height="200" rx="30" fill="${theme.card}"/>
<g transform="translate(${moveToMiddle} 0)">
${stars.map(drawStar).join('\n')}
<g mask="url(#window)">${digitPictures.join('\n')}</g>
<text x="${wordsStart}" y="94" font-size="38" font-weight="600" fill="${theme.ink}">GitHub stars</text>
<text x="${wordsStart}" y="132" font-size="28" fill="${theme.text}">${favouriteStars} on ${favourite}</text>
</g>
</svg>
`
}

const repositories = await fetchRepositories()
const starCount = countStars(repositories)

for (const [themeName, theme] of Object.entries(themes)) {
  const pictureFile = new URL(`../images/stars-${themeName}.svg`, import.meta.url)

  writeFileSync(pictureFile, drawPicture(starCount, theme))
}

console.log(`${starCount.total} stars, ${starCount.favouriteStars} on ${starCount.favourite}`)
