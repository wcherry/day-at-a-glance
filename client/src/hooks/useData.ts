import { useState, useEffect } from 'react';
import {
  fetchWeather, fetchCalendar, fetchTasks, fetchAlarms,
  fetchNotifications, fetchNews, fetchGallery,
  createTask, updateTask, deleteTask,
} from '../api';
import type { Weather, CalendarDay, Task, Alarm, Notification, NewsItem, GalleryItem } from '../types';

export function useWeather() {
  const [data, setData] = useState<Weather | null>(null);

  useEffect(() => {
    if (!navigator.geolocation) {
      fetchWeather().then(setData);
      return;
    }
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => fetchWeather(coords.latitude, coords.longitude).then(setData),
      () => fetchWeather().then(setData),
      { timeout: 8000 },
    );
  }, []);

  return data;
}

export function useCalendar() {
  const [data, setData] = useState<CalendarDay[]>([]);
  useEffect(() => { fetchCalendar().then(setData); }, []);
  return data;
}

export function useTasks() {
  const [tasks, setTasks] = useState<Task[]>([]);
  useEffect(() => { fetchTasks().then(setTasks); }, []);

  const toggle = async (id: number, done: boolean) => {
    setTasks(prev => prev.map(t => t.id === id ? { ...t, done } : t));
    await updateTask(id, { done });
  };

  const add = async (title: string) => {
    const task = await createTask(title, 'Today', 'normal');
    setTasks(prev => [...prev, task]);
  };

  const remove = async (id: number) => {
    setTasks(prev => prev.filter(t => t.id !== id));
    await deleteTask(id);
  };

  return { tasks, toggle, add, remove };
}

export function useAlarms() {
  const [data, setData] = useState<Alarm[]>([]);
  useEffect(() => { fetchAlarms().then(setData); }, []);
  return data;
}

export function useNotifications() {
  const [data, setData] = useState<Notification[]>([]);
  useEffect(() => { fetchNotifications().then(setData); }, []);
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

  const refresh = () => setTick(t => t + 1);

  return { data, loading, error, refresh };
}

export function useGallery() {
  const [data, setData] = useState<GalleryItem[]>([]);
  useEffect(() => { fetchGallery().then(setData); }, []);
  return data;
}
