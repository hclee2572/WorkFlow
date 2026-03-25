import React, { createContext, useContext, useState, useEffect } from 'react';

const API = 'http://localhost:5000/api';
const LS_SITE = 'wf_selected_site';
const LS_PROJECT = 'wf_selected_project';

const ProjectContext = createContext(null);

export const ProjectProvider = ({ children }) => {
    const [sites, setSites] = useState([]);
    const [projects, setProjects] = useState([]); // 선택된 현장의 프로젝트들
    const [allProjects, setAllProjects] = useState([]); // 전체 프로젝트

    // localStorage에서 복원
    const [selectedSite, setSelectedSiteState] = useState(() => {
        try { return JSON.parse(localStorage.getItem(LS_SITE)) || null; } catch { return null; }
    });
    const [selectedProject, setSelectedProjectState] = useState(() => {
        try { return JSON.parse(localStorage.getItem(LS_PROJECT)) || null; } catch { return null; }
    });

    // 현장 목록 로드
    const fetchSites = async () => {
        try {
            const res = await fetch(`${API}/sites`);
            const data = await res.json();
            setSites(data);
            return data;
        } catch (e) { console.error('Sites fetch error:', e); return []; }
    };

    // 프로젝트 목록 로드 (현장 필터 가능)
    const fetchProjects = async (siteId) => {
        try {
            const url = siteId ? `${API}/projects?SiteId=${siteId}` : `${API}/projects`;
            const res = await fetch(url);
            const data = await res.json();
            if (siteId) setProjects(data);
            else setAllProjects(data);
            return data;
        } catch (e) { console.error('Projects fetch error:', e); return []; }
    };

    // 초기 로드
    useEffect(() => {
        const init = async () => {
            const s = await fetchSites();
            await fetchProjects(null); // 전체 프로젝트 로드

            // 저장된 현장이 여전히 유효한지 확인
            if (selectedSite) {
                const stillExists = s.find(x => x.id === selectedSite.id);
                if (!stillExists) {
                    setSelectedSiteState(null);
                    setSelectedProjectState(null);
                    localStorage.removeItem(LS_SITE);
                    localStorage.removeItem(LS_PROJECT);
                } else {
                    await fetchProjects(selectedSite.id);
                }
            }
        };
        init();
    }, []);

    const setSite = async (site) => {
        setSelectedSiteState(site);
        setSelectedProjectState(null); // 현장 바뀌면 프로젝트 초기화
        if (site) {
            localStorage.setItem(LS_SITE, JSON.stringify(site));
            const projs = await fetchProjects(site.id);
            // 첫 번째 프로젝트 자동 선택
            if (projs.length > 0) {
                setSelectedProjectState(projs[0]);
                localStorage.setItem(LS_PROJECT, JSON.stringify(projs[0]));
            }
        } else {
            localStorage.removeItem(LS_SITE);
            localStorage.removeItem(LS_PROJECT);
            await fetchProjects(null);
        }
    };

    const setProject = (project) => {
        setSelectedProjectState(project);
        if (project) localStorage.setItem(LS_PROJECT, JSON.stringify(project));
        else localStorage.removeItem(LS_PROJECT);
    };

    const refreshSites = () => fetchSites();
    // 현장별 projects 업데이트
    const refreshProjects = (siteId) => fetchProjects(siteId || selectedSite?.id);
    // 전체 allProjects 로드 (관리 페이지 전용)
    const refreshAllProjects = () => fetchProjects(null);

    return (
        <ProjectContext.Provider value={{
            sites, projects, allProjects,
            selectedSite, selectedProject,
            setSite, setProject,
            refreshSites, refreshProjects, refreshAllProjects
        }}>
            {children}
        </ProjectContext.Provider>
    );
};

export const useProject = () => {
    const ctx = useContext(ProjectContext);
    if (!ctx) throw new Error('useProject must be used inside ProjectProvider');
    return ctx;
};

export default ProjectContext;
