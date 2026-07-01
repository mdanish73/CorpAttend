import json
import numpy as np
from deepface import DeepFace
import cv2
from typing import List, Optional, Tuple
import os
import sys
from dotenv import load_dotenv

if hasattr(sys, '_MEIPASS'):
    load_dotenv(os.path.join(sys._MEIPASS, '.env'))
else:
    load_dotenv()

MODEL_NAME = os.getenv("MODEL_NAME", "VGG-Face")
DETECTOR_BACKEND = os.getenv("DETECTOR_BACKEND", "opencv")
DISTANCE_METRIC = os.getenv("DISTANCE_METRIC", "cosine")

class FaceService:
    @staticmethod
    def get_embedding(image_path: str) -> Optional[List[float]]:
        try:
            embeddings = DeepFace.represent(
                img_path=image_path,
                model_name=MODEL_NAME,
                detector_backend=DETECTOR_BACKEND,
                enforce_detection=True
            )
            if embeddings:
                return embeddings[0]["embedding"]
        except Exception as e:
            print(f"Error extracting embedding: {e}")
        return None

    @staticmethod
    def get_embedding_from_frame(frame: np.ndarray) -> Optional[List[float]]:
        try:
            # Check for spoofing first if available in the installed version
            try:
                faces = DeepFace.extract_faces(
                    img_path=frame,
                    detector_backend=DETECTOR_BACKEND,
                    enforce_detection=True,
                    anti_spoofing=True
                )
                if faces:
                    # faces[0] is a dict. Check if 'is_real' exists and is False
                    if "is_real" in faces[0] and not faces[0]["is_real"]:
                        print("Spoof detected!")
                        return None
            except TypeError:
                # anti_spoofing not supported in this version, ignore
                pass

            embeddings = DeepFace.represent(
                img_path=frame,
                model_name=MODEL_NAME,
                detector_backend=DETECTOR_BACKEND,
                enforce_detection=True
            )
            if embeddings:
                return embeddings[0]["embedding"]
        except Exception as e:
            print(f"Error extracting embedding from frame: {e}")
        return None

    @staticmethod
    def cosine_distance(v1: List[float], v2: List[float]) -> float:
        v1 = np.array(v1)
        v2 = np.array(v2)
        return 1 - (np.dot(v1, v2) / (np.linalg.norm(v1) * np.linalg.norm(v2)))
