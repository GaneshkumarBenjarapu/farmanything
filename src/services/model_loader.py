import os
import pickle
import pandas as pd
from src.core.logging import get_logger

logger = get_logger("model_loader")

class ModelLoader:
    _instance = None

    def __new__(cls):
        if cls._instance is None:
            cls._instance = super(ModelLoader, cls).__new__(cls)
            cls._instance._initialized = False
        return cls._instance

    def __init__(self):
        if self._initialized:
            return
        
        self.base_dir = os.path.join(os.getcwd(), "dataset")
        
        # Models
        self.crop_model = None
        self.fertilizer_model = None
        self.market_model = None
        
        # Encoders
        self.crop_encoder = None
        self.fertilizer_encoder = None
        self.soil_encoder = None
        
        # Market Encoders
        self.market_commodity_encoder = None
        self.market_district_encoder = None
        self.market_market_encoder = None
        self.market_state_encoder = None
        
        # Datasets (Pandas DataFrames)
        self.weather_df = None
        self.soil_health_df = None
        self.satellite_df = None
        self.schemes_df = None
        self.faostat_df = None
        self.agmarknet_df = None

        self._initialized = True

    def load_all(self):
        logger.info("Loading ML models and datasets...")
        
        try:
            import joblib
            # Load Crop Model & Encoder
            crop_model_path = os.path.join(self.base_dir, "Crop rec", "crop_recommendation_model.pkl")
            if os.path.exists(crop_model_path):
                self.crop_model = joblib.load(crop_model_path)
            
            crop_enc_path = os.path.join(self.base_dir, "crop_encoder.pkl")
            if os.path.exists(crop_enc_path):
                self.crop_encoder = joblib.load(crop_enc_path)

            # Load Fertilizer Model & Encoders
            fert_model_path = os.path.join(self.base_dir, "fertilizer_recommendation_model.pkl")
            if os.path.exists(fert_model_path):
                self.fertilizer_model = joblib.load(fert_model_path)
            
            fert_enc_path = os.path.join(self.base_dir, "fertilizer_encoder.pkl")
            if os.path.exists(fert_enc_path):
                self.fertilizer_encoder = joblib.load(fert_enc_path)

            soil_enc_path = os.path.join(self.base_dir, "soil_encoder.pkl")
            if os.path.exists(soil_enc_path):
                self.soil_encoder = joblib.load(soil_enc_path)
        except Exception as e:
            logger.error(f"Error loading Crop/Fertilizer models: {e}")

        # Load Market Model & Encoders
        market_dir = os.path.join(self.base_dir, "AGMARKET")
        try:
            market_model_path = os.path.join(market_dir, "market_price_prediction_model.pkl")
            if os.path.exists(market_model_path):
                self.market_model = joblib.load(market_model_path)
        except Exception as e:
            logger.warning(f"Market ML model could not be loaded ({e}). Fallback to Agmarknet dataset and heuristics.")

        try:
            comm_enc_path = os.path.join(market_dir, "commodity_encoder.pkl")
            if os.path.exists(comm_enc_path):
                self.market_commodity_encoder = joblib.load(comm_enc_path)
                    
            dist_enc_path = os.path.join(market_dir, "district_encoder.pkl")
            if os.path.exists(dist_enc_path):
                self.market_district_encoder = joblib.load(dist_enc_path)
                    
            mkt_enc_path = os.path.join(market_dir, "market_encoder.pkl")
            if os.path.exists(mkt_enc_path):
                self.market_market_encoder = joblib.load(mkt_enc_path)
                    
            state_enc_path = os.path.join(market_dir, "state_encoder.pkl")
            if os.path.exists(state_enc_path):
                self.market_state_encoder = joblib.load(state_enc_path)
        except Exception as e:
            logger.error(f"Error loading Market encoders: {e}")

        # Load Datasets
        try:
            self.weather_df = pd.read_csv(os.path.join(self.base_dir, "IMD Weather", "imd_weather_sample.csv"))
            self.soil_health_df = pd.read_csv(os.path.join(self.base_dir, "soil_health_card_sample.csv"))
            self.satellite_df = pd.read_csv(os.path.join(self.base_dir, "Sentinel", "sentinel2_indices_sample.csv"))
            self.schemes_df = pd.read_csv(os.path.join(self.base_dir, "GOVT Schem", "government_schemes_dataset.csv"))
            self.faostat_df = pd.read_csv(os.path.join(self.base_dir, "FAOSTAT", "faostat_india_sample.csv"))
            agmark_sample = os.path.join(market_dir, "agmarknet_sample.csv")
            if os.path.exists(agmark_sample):
                self.agmarknet_df = pd.read_csv(agmark_sample)
        except Exception as e:
            logger.error(f"Error loading datasets: {e}")

        logger.info("Finished loading models and datasets.")

model_loader = ModelLoader()
