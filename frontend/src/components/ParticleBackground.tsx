import React, { useEffect, useRef } from 'react';

const ParticleBackground: React.FC = () => {
    const canvasRef = useRef<HTMLCanvasElement>(null);

    useEffect(() => {
        const canvas = canvasRef.current;
        if (!canvas) return;

        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let width = canvas.width = window.innerWidth;
        let height = canvas.height = window.innerHeight;

        interface Particle {
            x: number;
            y: number;
            z: number;
            initialX: number;
            initialY: number;
            initialZ: number;
            color: string;
            size: number;
        }

        let particles: Particle[] = [];
        const numParticles = 400;

        // Palette of Oranges based on Sittara theme
        const colors = [
            '#FF6600', // Bright Orange
            '#FF8533', // Lighter Orange
            '#E65C00', // Deep Orange
            '#FF9955', // Soft Orange
            '#CC5200'  // Darker Amber
        ];

        let mouseX = width / 2;
        let mouseY = height / 2;
        let targetX = mouseX;
        let targetY = mouseY;

        const handleMouseMove = (e: MouseEvent) => {
            targetX = e.clientX;
            targetY = e.clientY;
        };

        const init = () => {
            particles = [];
            for (let i = 0; i < numParticles; i++) {
                // Distribute them in a 3D sphere
                const u = Math.random();
                const v = Math.random();
                const theta = 2 * Math.PI * u;
                const phi = Math.acos(2 * v - 1);
                const r = 300 + Math.random() * 250; // Radius range

                const x = r * Math.sin(phi) * Math.cos(theta);
                const y = r * Math.sin(phi) * Math.sin(theta);
                const z = r * Math.cos(phi);

                particles.push({
                    x,
                    y,
                    z,
                    initialX: x,
                    initialY: y,
                    initialZ: z,
                    color: colors[Math.floor(Math.random() * colors.length)],
                    size: Math.random() * 2 + 1,
                });
            }
        };

        let animationFrameId: number;
        let angleX = 0;
        let angleY = 0;

        const animate = () => {
            if (!ctx || !canvas) return;

            // Clear transparently
            ctx.clearRect(0, 0, width, height);

            // Smooth mouse movement interpolation
            mouseX += (targetX - mouseX) * 0.05;
            mouseY += (targetY - mouseY) * 0.05;

            // Calculate rotation based on mouse position relative to center
            const rotX = (mouseY - height / 2) * 0.0003;
            const rotY = (mouseX - width / 2) * 0.0003;

            angleX += rotX + 0.001; // Base continuous rotation + mouse influence
            angleY += rotY + 0.002;

            const cosX = Math.cos(angleX);
            const sinX = Math.sin(angleX);
            const cosY = Math.cos(angleY);
            const sinY = Math.sin(angleY);

            particles.forEach(p => {
                // Rotate around Y axis
                const x1 = p.initialX * cosY - p.initialZ * sinY;
                const z1 = p.initialZ * cosY + p.initialX * sinY;

                // Rotate around X axis
                const y2 = p.initialY * cosX - z1 * sinX;
                const z2 = z1 * cosX + p.initialY * sinX;

                p.x = x1;
                p.y = y2;
                p.z = z2;

                // Perspective projection
                const focalLength = 1000;
                const scale = focalLength / (focalLength + p.z + 400);

                if (scale > 0) {
                    const px = width / 2 + p.x * scale;
                    const py = height / 2 + p.y * scale;

                    ctx.beginPath();
                    ctx.arc(px, py, Math.max(0.1, p.size * scale), 0, Math.PI * 2);
                    ctx.fillStyle = p.color;
                    // Opacity based on depth for 3D effect
                    ctx.globalAlpha = Math.max(0.1, Math.min(1, scale * 1.5 - 0.5));

                    ctx.shadowBlur = Math.max(0, 4 * scale);
                    ctx.shadowColor = p.color;
                    ctx.fill();
                }
            });

            ctx.globalAlpha = 1; // reset alpha

            animationFrameId = requestAnimationFrame(animate);
        };

        const handleResize = () => {
            if (!canvas) return;
            width = canvas.width = window.innerWidth;
            height = canvas.height = window.innerHeight;
            init();
        };

        init();
        animate();

        window.addEventListener('resize', handleResize);
        window.addEventListener('mousemove', handleMouseMove);

        return () => {
            window.removeEventListener('resize', handleResize);
            window.removeEventListener('mousemove', handleMouseMove);
            if (animationFrameId) {
                cancelAnimationFrame(animationFrameId);
            }
        };
    }, []);

    return (
        <canvas
            ref={canvasRef}
            className="fixed inset-0 w-full h-full pointer-events-none -z-10"
        />
    );
};

export default ParticleBackground;
