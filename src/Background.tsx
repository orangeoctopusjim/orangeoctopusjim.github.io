import React, { useMemo, useEffect, useRef } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { ShaderMaterial, Vector2, OrthographicCamera } from 'three'
import audioWorkletScriptURL from './audioWorkletScript.js?url'

import backgroundFrag from './shaders/background.frag'
import vertexShader from './shaders/default.vert'

const FullscreenPlane = ({
  intensityRef,
}: {
  intensityRef: React.MutableRefObject<number>
}) => {
  const { size } = useThree()

  const shaderMaterial = useMemo(
    () =>
      new ShaderMaterial({
        uniforms: {
          u_time: { value: 0.0 },
          u_resolution: { value: new Vector2() },
          intensity: { value: 0.0 },
        },
        vertexShader,
        fragmentShader: backgroundFrag,
      }),
    []
  )

  // Keep the shader's resolution in sync with the canvas so the pattern
  // doesn't stretch when the window is resized.
  useEffect(() => {
    shaderMaterial.uniforms.u_resolution.value.set(size.width, size.height)
  }, [shaderMaterial, size.width, size.height])

  useFrame(({ clock }) => {
    shaderMaterial.uniforms.u_time.value = clock.getElapsedTime()
    shaderMaterial.uniforms.intensity.value = intensityRef.current
  })

  return (
    <mesh scale={[size.width, size.height, 1]} material={shaderMaterial}>
      <planeGeometry args={[1, 1]} />
    </mesh>
  )
}

const updateCamera = (
  camera: OrthographicCamera,
  size: { width: number; height: number }
) => {
  camera.left = -size.width / 2
  camera.right = size.width / 2
  camera.top = size.height / 2
  camera.bottom = -size.height / 2
  camera.updateProjectionMatrix()
}

export const BackgroundCanvas: React.FC<{ soundOn: boolean }> = ({
  soundOn,
}) => {
  const audioRef = useRef<HTMLAudioElement>(null!)
  const audioContextRef = useRef<AudioContext | null>(null)
  const intensityRef = useRef(0)

  useEffect(() => {
    if (soundOn) {
      audioContextRef.current?.resume()
      audioRef.current.play()
    } else {
      audioRef.current.pause()
    }
  }, [soundOn])

  // Route the <audio> element through an AudioWorklet that measures volume,
  // which drives the shader's `intensity` uniform.
  useEffect(() => {
    const audioContext = new AudioContext()
    audioContextRef.current = audioContext
    const audioElement = audioRef.current
    let node: AudioWorkletNode | undefined
    // In StrictMode this effect mounts twice; make sure only the live one wires
    // up the element (it can only ever be attached to one source node).
    let cancelled = false

    audioContext.audioWorklet
      .addModule(audioWorkletScriptURL)
      .then(() => {
        if (cancelled) return

        const mediaElementSource =
          audioContext.createMediaElementSource(audioElement)
        const gainNode = audioContext.createGain()

        node = new AudioWorkletNode(audioContext, 'audio-monitor', {
          parameterData: {
            clipLevel: 0.98, // Level at which audio is considered clipped
            averaging: 0.9, // Smoothing factor for volume measurements
            clipLag: 750, // Duration (ms) to hold the clipping indicator
          },
        })

        node.port.onmessage = event => {
          const volumes: { value: number }[] = event.data.volume
          if (volumes.length) {
            intensityRef.current =
              volumes.reduce((sum, v) => sum + v.value, 0) / volumes.length
          }
        }

        // Send audio both to the speakers and to the volume monitor.
        mediaElementSource.connect(gainNode)
        gainNode.connect(audioContext.destination)
        gainNode.connect(node)
        node.connect(audioContext.destination)
      })
      .catch(err => {
        if (!cancelled) console.error(err)
      })

    return () => {
      cancelled = true
      if (node) {
        node.disconnect()
        node.port.close()
      }
      audioContext.close()
      if (audioContextRef.current === audioContext) {
        audioContextRef.current = null
      }
    }
  }, [])

  return (
    <>
      <audio src="ladybug.m4a" ref={audioRef} loop />
      <Canvas
        orthographic
        camera={{
          near: -1000,
          far: 1000,
          position: [0, 0, 1],
          zoom: 1,
        }}
        onCreated={({ gl, camera }) => {
          const handleResize = () => {
            const size = {
              width: window.innerWidth,
              height: window.innerHeight,
            }
            updateCamera(camera as OrthographicCamera, size)
            gl.setSize(size.width, size.height)
          }

          window.addEventListener('resize', handleResize)
          handleResize()
        }}
      >
        <FullscreenPlane intensityRef={intensityRef} />
      </Canvas>
    </>
  )
}
