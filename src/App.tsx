import { useState } from 'react'
import { BackgroundCanvas } from './Background'

import './styles.css'

import titleImage from './assets/title.png'
import jimImage from './assets/jim.png'
import appleMusic from './assets/icons/apple-music.svg'
import facebook from './assets/icons/facebook.svg'
import instagram from './assets/icons/instagram.svg'
import soundcloud from './assets/icons/soundcloud.svg'
import spotify from './assets/icons/spotify.svg'
import youtube from './assets/icons/youtube.svg'

import { MdMail, MdVolumeUp, MdVolumeOff } from 'react-icons/md'

// Positions are percentages of the Jim image, placing each icon on the artwork.
const socialLinks = [
  {
    name: 'Apple Music',
    icon: appleMusic,
    href: 'https://music.apple.com/ca/artist/orange-octopus-jim/1722913416',
    top: '74%',
    left: '72%',
  },
  {
    name: 'Facebook',
    icon: facebook,
    href: 'https://www.facebook.com/profile.php?id=61554985387535',
    top: '57%',
    left: '25%',
  },
  {
    name: 'Instagram',
    icon: instagram,
    href: 'https://www.instagram.com/orangeoctopusjim',
    top: '67%',
    left: '35%',
  },
  {
    name: 'SoundCloud',
    icon: soundcloud,
    href: 'https://soundcloud.com/orangeoctopusjim',
    top: '85%',
    left: '63%',
  },
  {
    name: 'Spotify',
    icon: spotify,
    href: 'https://open.spotify.com/artist/4e7WxRPI3ysWogDPUsxTXv?si=VnTjwi65SHep8Y3sLZSHpA',
    top: '72%',
    left: '56%',
  },
  {
    name: 'YouTube',
    icon: youtube,
    href: 'https://www.youtube.com/@orangeoctopusjim',
    top: '75%',
    left: '20%',
  },
]

function App() {
  const [soundOn, setSoundOn] = useState(false)

  return (
    <div className="w-full h-full">
      <div className="w-full h-full absolute z-0 m-0">
        <BackgroundCanvas soundOn={soundOn} />
      </div>
      <div className="w-full h-full flex flex-col absolute z-10">
        <header className="flex justify-center items-center h-[15%]">
          <img
            className="max-h-full max-w-full object-contain"
            src={titleImage}
            alt="Orange Octopus Jim"
          />
        </header>
        <main className="flex justify-center items-center h-[75%] relative">
          <div
            className="relative aspect-ratio-container"
            style={{ aspectRatio: '120/94' }}
          >
            <img
              className="absolute top-0 left-0 w-full h-full object-contain"
              src={jimImage}
              alt="Jim"
            />
            <button
              className="bg-purple-600 text-white py-2 px-4 rounded-full flex flex-row gap-2 items-center absolute top-0 left-1/2 -translate-x-1/2 -translate-y-1/2"
              onClick={() => setSoundOn(on => !on)}
              aria-label={soundOn ? 'Mute music' : 'Play music'}
            >
              {soundOn ? <MdVolumeUp /> : <MdVolumeOff />}
            </button>
            {socialLinks.map(({ name, icon, href, top, left }) => (
              <a
                key={name}
                href={href}
                target="_blank"
                rel="noopener noreferrer"
                className="absolute -translate-x-1/2 -translate-y-1/2"
                style={{ top, left }}
              >
                <img src={icon} alt={name} />
              </a>
            ))}
          </div>
        </main>
        <footer className="flex justify-center items-center text-white h-[10%]">
          <a
            href="mailto:ooj@orangeoctopusjim.ink"
            className="bg-orange-600 text-white py-2 px-4 rounded-full flex flex-row gap-2 items-center"
          >
            <MdMail />
            Contact
          </a>
        </footer>
      </div>
    </div>
  )
}

export default App
