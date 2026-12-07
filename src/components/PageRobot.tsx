'use client';

import { useEffect, useRef } from 'react';

const robotModulePath = '/jen/robot.js';
type RobotModule = { mountRobot: (element: HTMLDivElement, course: boolean) => () => void };

function prepareImports() {
    if (document.getElementById('home-robot-imports')) return;

    const map = document.createElement('script');
    map.id = 'home-robot-imports';
    map.type = 'importmap';
    map.textContent = JSON.stringify({
        imports: { three: '/library/threejs/build/three.module.js' },
    });
    document.head.appendChild(map);
}

export default function PageRobot({ course = false }: { course?: boolean }) {
    const element = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const container = element.current;
        if (!container) return;

        prepareImports();
        let cancelled = false;
        let dispose: (() => void) | undefined;
        import(/* webpackIgnore: true */ robotModulePath).then(({ mountRobot }: RobotModule) => {
            if (!cancelled) dispose = mountRobot(container, course);
        }).catch((error) => {
            if (!cancelled) console.warn('Не удалось загрузить анимацию робота.', error);
        });

        return () => {
            cancelled = true;
            dispose?.();
        };
    }, [course]);

    return (
        <div ref={element} id="robot">
            <div className="robot-portal" aria-hidden="true" />
            <button type="button" className="robot-hit-area" aria-label="Уронить робота" disabled />
        </div>
    );
}
