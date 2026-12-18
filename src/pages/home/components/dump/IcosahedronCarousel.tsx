import { useMemo } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls, Html, Edges } from '@react-three/drei'
import * as THREE from 'three'
import { clients, type Client } from '@/data/clients' // Adjust path if necessary
import './IcosahedronCarousel.css'

const RADIUS = 10
const WIREFRAME_COLOR = '#eb1010'
const EDGE_THICKNESS = 1

// --- COMPONENT: Individual HTML Face ---
interface FaceCardProps {
  position: [number, number, number]
  quaternion: [number, number, number, number]
  client: Client
}

function FaceCard({ position, quaternion, client }: FaceCardProps) {
  return (
    <group position={position} quaternion={quaternion}>
      {/* 
        scale={0.1} shrinks the CSS pixels (e.g., 120px) down to fit the 3D units. 
        zIndexRange ensures the HTML cards sort properly behind the 3D geometry when rotated. 
      */}
      <Html transform center scale={0.1} zIndexRange={[100, 0]}>
        <div className="client-icosahedron-card">
          {client.logo ? (
            <img src={client.logo} alt={client.name} className="client-icosahedron-logo" />
          ) : (
            <span className="client-icosahedron-name">{client.name}</span>
          )}
        </div>
      </Html>
    </group>
  )
}

// --- COMPONENT: The 3D Geometry and Math ---
function IcosahedronScene({ clients }: { clients: Client[] }) {
  // Calculate icosahedron faces, centroids, and rotations once
  const faceData = useMemo(() => {
    // .toNonIndexed() ensures we can safely read the vertices 3 at a time without index errors
    const geo = new THREE.IcosahedronGeometry(RADIUS, 0).toNonIndexed()
    const pos = geo.attributes.position
    const data = []

    // Loop through every triangle (3 vertices at a time)
    for (let i = 0; i < pos.count; i += 3) {
      const a = new THREE.Vector3().fromBufferAttribute(pos, i)
      const b = new THREE.Vector3().fromBufferAttribute(pos, i + 1)
      const c = new THREE.Vector3().fromBufferAttribute(pos, i + 2)

      // Find center of the triangle
      const centroid = new THREE.Vector3().add(a).add(b).add(c).divideScalar(3)

      // Find outward direction (normal)
      const cb = new THREE.Vector3().subVectors(c, b)
      const ab = new THREE.Vector3().subVectors(a, b)
      const normal = new THREE.Vector3().crossVectors(cb, ab).normalize()

      // Calculate the rotation so the HTML div faces directly outward
      const dummy = new THREE.Object3D()
      dummy.position.copy(centroid)
      dummy.lookAt(centroid.clone().add(normal))

      // Push the position outward slightly so the HTML doesn't clip into the wireframe lines
      const offsetPosition = centroid.add(normal.multiplyScalar(0.2))

      data.push({
        position: offsetPosition.toArray() as [number, number, number],
        quaternion: dummy.quaternion.toArray() as [number, number, number, number],
      })
    }
    return data
  }, [])

  return (
    <group>
      {/* 1. The Wireframe Base */}
      <mesh>
        <icosahedronGeometry args={[RADIUS, 0]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0.96} />
        {/* Edges gives us the "fat line" thickness missing from standard webgl wireframes */}
        <Edges scale={1} threshold={1} color={WIREFRAME_COLOR} linewidth={EDGE_THICKNESS} />
      </mesh>

      {/* 2. The HTML Faces */}
      {faceData.map((face, index) => {
        // Repeat clients if we have fewer than 20 (the number of icosahedron faces)
        const client = clients[index % clients.length]
        return (
          <FaceCard 
            key={`face-${index}`} 
            position={face.position} 
            quaternion={face.quaternion} 
            client={client} 
          />
        )
      })}
    </group>
  )
}

// --- COMPONENT: Main Wrapper & Canvas Setup ---
export function IcosahedronCarousel() {
  return (
    <div className="icosahedron-container">
      <Canvas
        dpr={[1, 1.75]}
        camera={{ position: [0, 0, 30], fov: 40, near: 0.1, far: 200 }}
      >
        <OrbitControls 
          enableZoom={true} 
          enablePan={false} 
          enableRotate={true}
          autoRotate={true} 
          autoRotateSpeed={1.5}
        />
        <IcosahedronScene clients={clients} />
      </Canvas>
      <h2 className="icosahedron-title">Our Partners</h2>
    </div>
  )
}