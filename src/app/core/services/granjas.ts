import { Injectable, inject, NgZone } from '@angular/core';
import { Observable } from 'rxjs';
import { Granja, EvaluacionCompleta } from '../models/evaluacion.interface';

import { initializeApp } from 'firebase/app';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  deleteDoc,
  updateDoc,
  getDoc,
  onSnapshot,
  query,
  where,
  Timestamp
} from 'firebase/firestore';
import { environment } from '../../../environments/environment';

// Inicializar Firebase directamente con el SDK nativo
const app = initializeApp(environment.firebase);
const db = getFirestore(app);

@Injectable({
  providedIn: 'root'
})
export class GranjasService {
  private ngZone = inject(NgZone);

  constructor() {}

  /** Convierte un objeto a un plain object compatible con Firestore */
  private toFirestore(obj: any, excludeId = true): any {
    const result: any = {};
    for (const key of Object.keys(obj)) {
      if (excludeId && key === 'id') continue;
      const val = obj[key];
      if (val instanceof Date) {
        result[key] = Timestamp.fromDate(val);
      } else if (Array.isArray(val)) {
        result[key] = val.map(v => (typeof v === 'object' && v !== null ? this.toFirestore(v, false) : v));
      } else if (typeof val === 'object' && val !== null) {
        result[key] = this.toFirestore(val, false);
      } else {
        result[key] = val;
      }
    }
    return result;
  }

  /** Convierte Timestamps de Firestore de vuelta a Date */
  private fromFirestore(obj: any): any {
    if (obj === null || obj === undefined) return obj;
    if (obj instanceof Timestamp || (obj && typeof obj.toDate === 'function')) {
      return obj.toDate();
    }
    if (Array.isArray(obj)) {
      return obj.map(v => this.fromFirestore(v));
    }
    if (typeof obj === 'object') {
      const result: any = {};
      for (const key of Object.keys(obj)) {
        result[key] = this.fromFirestore(obj[key]);
      }
      return result;
    }
    return obj;
  }

  /** Escucha en tiempo real una colección y emite los datos como Observable */
  private listenCollection<T>(collectionName: string, constraints: any[] = []): Observable<T[]> {
    return new Observable<T[]>(subscriber => {
      const colRef = collection(db, collectionName);
      const q = constraints.length > 0 ? query(colRef, ...constraints) : query(colRef);
      const unsubscribe = onSnapshot(q,
        (snapshot) => {
          const items: T[] = [];
          snapshot.forEach(docSnap => {
            const data = this.fromFirestore(docSnap.data());
            items.push({ id: docSnap.id, ...data } as T);
          });
          // Ejecutar dentro de la zona de Angular para que detecte los cambios
          this.ngZone.run(() => {
            subscriber.next(items);
          });
        },
        (error) => {
          this.ngZone.run(() => {
            subscriber.error(error);
          });
        }
      );
      return () => unsubscribe();
    });
  }

  // ========== GRANJAS ==========

  obtenerGranjas(): Observable<Granja[]> {
    return this.listenCollection<Granja>('granjas');
  }

  agregarGranja(granja: Granja): Observable<boolean> {
    return new Observable<boolean>(subscriber => {
      const colRef = collection(db, 'granjas');
      const newDoc = doc(colRef);
      granja.id = newDoc.id;
      if (!granja.fechaRegistro) granja.fechaRegistro = new Date();
      setDoc(newDoc, this.toFirestore(granja))
        .then(() => this.ngZone.run(() => { subscriber.next(true); subscriber.complete(); }))
        .catch(err => this.ngZone.run(() => subscriber.error(err)));
    });
  }

  obtenerGranjaPorId(id: string): Observable<Granja | undefined> {
    return new Observable<Granja | undefined>(subscriber => {
      const docRef = doc(db, 'granjas', id);
      getDoc(docRef)
        .then(docSnap => {
          this.ngZone.run(() => {
            if (docSnap.exists()) {
              const data = this.fromFirestore(docSnap.data());
              subscriber.next({ id: docSnap.id, ...data } as Granja);
            } else {
              subscriber.next(undefined);
            }
            subscriber.complete();
          });
        })
        .catch(err => this.ngZone.run(() => subscriber.error(err)));
    });
  }

  actualizarGranja(granja: Granja): Observable<boolean> {
    return new Observable<boolean>(subscriber => {
      const docRef = doc(db, 'granjas', granja.id);
      updateDoc(docRef, this.toFirestore(granja))
        .then(() => this.ngZone.run(() => { subscriber.next(true); subscriber.complete(); }))
        .catch(err => this.ngZone.run(() => subscriber.error(err)));
    });
  }

  eliminarGranja(id: string): Observable<boolean> {
    return new Observable<boolean>(subscriber => {
      const docRef = doc(db, 'granjas', id);
      deleteDoc(docRef)
        .then(() => this.ngZone.run(() => { subscriber.next(true); subscriber.complete(); }))
        .catch(err => this.ngZone.run(() => subscriber.error(err)));
    });
  }

  // ========== EVALUACIONES ==========

  guardarEvaluacion(evaluacion: EvaluacionCompleta): Observable<boolean> {
    return new Observable<boolean>(subscriber => {
      const colRef = collection(db, 'evaluaciones');
      const newDoc = doc(colRef);
      evaluacion.id = newDoc.id;
      setDoc(newDoc, this.toFirestore(evaluacion))
        .then(() => this.ngZone.run(() => { subscriber.next(true); subscriber.complete(); }))
        .catch(err => this.ngZone.run(() => subscriber.error(err)));
    });
  }

  obtenerEvaluaciones(): Observable<EvaluacionCompleta[]> {
    return this.listenCollection<EvaluacionCompleta>('evaluaciones');
  }

  obtenerEvaluacionesPorGranja(granjaId: string): Observable<EvaluacionCompleta[]> {
    return this.listenCollection<EvaluacionCompleta>('evaluaciones', [where('granjaId', '==', granjaId)]);
  }

  actualizarEvaluacion(evaluacion: EvaluacionCompleta): Observable<boolean> {
    return new Observable<boolean>(subscriber => {
      const docRef = doc(db, 'evaluaciones', evaluacion.id);
      updateDoc(docRef, this.toFirestore(evaluacion))
        .then(() => this.ngZone.run(() => { subscriber.next(true); subscriber.complete(); }))
        .catch(err => this.ngZone.run(() => subscriber.error(err)));
    });
  }

  eliminarEvaluacion(id: string): Observable<boolean> {
    return new Observable<boolean>(subscriber => {
      const docRef = doc(db, 'evaluaciones', id);
      deleteDoc(docRef)
        .then(() => this.ngZone.run(() => { subscriber.next(true); subscriber.complete(); }))
        .catch(err => this.ngZone.run(() => subscriber.error(err)));
    });
  }
}
