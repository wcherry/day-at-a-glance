import { useState, useEffect } from 'react';
import {
  fetchWeather, fetchCalendar, fetchAlarms,
  fetchNotifications, fetchNews, fetchGallery,
  fetchTasks, createTask, updateTask, deleteTask,
} from '../api';
import type { Weather, CalendarDay, Task, Alarm, Notification, NewsItem, GalleryItem } from '../types';

const REFRESH_INTERVAL = 10 * 60 * 1000;

// Keep showing the last good data when a background refresh fails.
const logFailure = (what: string) => (err: unknown) => console.error(`Failed to load ${what}`, err);

export function useWeather() {
  const [data, setData] = useState<Weather | null>(null);

  useEffect(() => {
    const load = () => {
      if (!navigator.geolocation) {
        fetchWeather().then(setData).catch(logFailure('weather'));
        return;
      }
      navigator.geolocation.getCurrentPosition(
        ({ coords }) => fetchWeather(coords.latitude, coords.longitude).then(setData).catch(logFailure('weather')),
        () => fetchWeather().then(setData).catch(logFailure('weather')),
        { timeout: 8000 },
      );
    };
    load();
    const id = setInterval(load, REFRESH_INTERVAL);
    return () => clearInterval(id);
  }, []);

  return data;
}

export function useCalendar() {
  const [data, setData] = useState<CalendarDay[]>([]);
  useEffect(() => {
    const load = () => fetchCalendar().then(setData).catch(logFailure('calendar'));
    load();
    const id = setInterval(load, REFRESH_INTERVAL);
    return () => clearInterval(id);
  }, []);
  return data;
}

export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([]);
  useEffect(() => {
    const load = () => fetchTasks().then(setTasks).catch(logFailure('tasks'));
    load();
    const id = setInterval(load, REFRESH_INTERVAL);
    return () => clearInterval(id);
  }, []);

  const toggle = async (id: string, done: boolean) => {
    setTasks(prev => prev.map(t => t.id === id ? { ...t, done } : t));
    try {
      await updateTask(id, { done });
    } catch (err) {
      console.error('Failed to update task', err);
      setTasks(prev => prev.map(t => t.id === id ? { ...t, done: !done } : t));
    }
  };

  const add = async (title: string) => {
    const task = await createTask(title);
    setTasks(prev => [...prev, task]);
  };

  const remove = async (id: string) => {
    const index = tasks.findIndex(t => t.id === id);
    const removed = tasks[index];
    setTasks(prev => prev.filter(t => t.id !== id));
    try {
      await deleteTask(id);
    } catch (err) {
      console.error('Failed to delete task', err);
      if (!removed) return;
      setTasks(prev => prev.some(t => t.id === id)
        ? prev
        : [...prev.slice(0, index), removed, ...prev.slice(index)]);
    }
  };

  return { tasks, toggle, add, remove };
}

export function useAlarms() {
  const [data, setData] = useState<Alarm[]>([]);
  useEffect(() => {
    const load = () => fetchAlarms().then(setData).catch(logFailure('alarms'));
    load();
    const id = setInterval(load, REFRESH_INTERVAL);
    return () => clearInterval(id);
  }, []);
  return data;
}

export function useNotifications() {
  const [data, setData] = useState<Notification[]>([]);
  useEffect(() => {
    const load = () => fetchNotifications().then(setData).catch(logFailure('notifications'));
    load();
    const id = setInterval(load, REFRESH_INTERVAL);
    return () => clearInterval(id);
  }, []);
  return data;
}

export function useNews() {
  const [data, setData] = useState<NewsItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    setLoading(true);
    setError(false);
    fetchNews()
      .then(d => { setData(d); setLoading(false); })
      .catch(() => { setError(true); setLoading(false); });
  }, [tick]);

  useEffect(() => {
    const id = setInterval(() => setTick(t => t + 1), REFRESH_INTERVAL);
    return () => clearInterval(id);
  }, []);

  const refresh = () => setTick(t => t + 1);

  return { data, loading, error, refresh };
}

export function useGallery() {
  const [data, setData] = useState<GalleryItem[]>([]);
  useEffect(() => {
    const load = () => fetchGallery().then(setData).catch(logFailure('gallery'));
    load();
    const id = setInterval(load, REFRESH_INTERVAL);
    return () => clearInterval(id);
  }, []);
  return data;
}
