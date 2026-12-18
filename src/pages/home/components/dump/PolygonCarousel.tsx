import { useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls, Html } from '@react-three/drei'
import * as THREE from 'three'
import './PolygonCarousel.css'

const AUTO_ROTATE_SPEED = 0.2

interface PolygonSceneProps {
  faces: React.ReactNode[]
}

function PolygonScene({ faces }: PolygonSceneProps) {
  const groupRef = useRef<THREE.Group>(null)

  // Dynamically calculate the radius based on how many faces you pass in
  const radius = useMemo(() => {
    const itemCount = Math.max(3, faces.length)
    // Tweak this multiplier (0.6) to space the faces further apart or closer together
    return Math.max(4, itemCount * 0.6)
  }, [faces.length])

  // Slowly auto-rotate the polygon
  useFrame((_, delta) => {
    if (groupRef.current) {
      groupRef.current.rotation.y += AUTO_ROTATE_SPEED * delta
    }
  })

  if (!faces || faces.length === 0) return null

  return (
    <group ref={groupRef}>
      {faces.map((face, index) => {
        const angle = (index / faces.length) * Math.PI * 2
        
        return (
          <group
            key={`face-${index}`}
            position={[
              Math.sin(angle) * radius,
              0,
              Math.cos(angle) * radius,
            ]}
            rotation={[0, angle, 0]} // Angles the face outward
          >
            {/* distanceFactor={15} is CRITICAL here so your CSS pixels don't swallow the 3D camera */}
            <Html transform center distanceFactor={15} zIndexRange={[100, 0]}>
              <div className="polygon-face">
                {face}
              </div>
            </Html>
          </group>
        )
      })}
    </group>
  )
}

// ------------------------------------------------------------------
// Main Component
// Pass your array of elements here: <PolygonCarousel faces={[<div/>, <div/>]} />
// ------------------------------------------------------------------

interface PolygonCarouselProps {
  faces?: React.ReactNode[]
}

export function PolygonCarousel({ faces }: PolygonCarouselProps) {
  // Fallback dummy faces so you see something if you forget to pass the array
  const activeFaces = faces && faces.length > 0 ? faces : [
    <h1 key="1" style={{ color: 'white' }}>Pass your</h1>,
    <h1 key="2" style={{ color: 'white' }}>React</h1>,
    <h1 key="3" style={{ color: 'white' }}>Elements</h1>,
    <h1 key="4" style={{ color: 'white' }}>As an</h1>,
    <h1 key="5" style={{ color: 'white' }}>Array</h1>,
  ]

  return (
    <div className="polygon-carousel">
      <Canvas
        dpr={[1, 1.75]}
        camera={{ position: [0, 1, 10], fov: 35, near: 0.1, far: 100 }}
      >
        <OrbitControls enableZoom={true} enablePan={false} enableRotate={true} />
        <PolygonScene faces={activeFaces} />
      </Canvas>
    </div>
  )
}