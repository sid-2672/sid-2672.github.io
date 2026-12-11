---
project: "sentiment-dashboard"
repo: "https://github.com/sid-2672/End-to-end-sentiment-analysis-dashboard"
fetched: "2026-12-11"
---

# End-to-End Sentiment Analysis Dashboard

This repository contains an end-to-end pipeline for training, evaluating, and comparing multiple sentiment analysis models. The project culminates in an interactive Streamlit dashboard where you can perform real-time sentiment analysis and compare the performance of classical machine learning, RNN, and Transformer-based models on the IMDB movie review dataset.

## Features

- **Multiple Model Architectures**: Implements and compares three types of NLP models:
    - **Classical ML**: Naive Bayes and Logistic Regression with TF-IDF features.
    - **Recurrent Neural Network**: A Bidirectional LSTM model.
    - **Transformer**: A fine-tuned DistilBERT model.
- **End-to-End Pipeline**: A single script (`run_pipeline.sh`) handles data preprocessing, model training, and dashboard launch.
- **Interactive Dashboard**: A Streamlit application for:
    - Real-time sentiment prediction on user-provided text.
    - Model selection to compare different approaches.
    - Performance benchmark visualization.
    - Basic model explainability for Logistic Regression (feature importance).
- **Modular Codebase**: Source code is organized into logical modules for preprocessing, feature engineering, training, and inference.

## Tech Stack

- **Backend & ML**: Python, PyTorch, Scikit-learn, Transformers (Hugging Face), NLTK, Spacy
- **Dashboard**: Streamlit
- **Data Handling**: Pandas, NumPy, Datasets (Hugging Face)
- **Utilities**: Joblib

## Repository Structure

The project is organized into the following key directories and files:

```
.
├── dashboard/
│   └── app.py              # Streamlit dashboard application
├── src/
│   ├── preprocessing.py    # Loads and cleans the IMDB dataset
│   ├── features.py         # Creates TF-IDF features for classical models
│   ├── train_classical.py  # Trains Naive Bayes and Logistic Regression
│   ├── train_rnn.py        # Trains the LSTM model
│   ├── train_transformer.py # Fine-tunes the DistilBERT model
│   ├── inference.py        # Logic for making predictions with saved models
│   └── explainability.py   # Functions for model explainability plots
├── config.py               # Central configuration for paths and hyperparameters
├── requirements.txt        # Python dependencies
├── run_pipeline.sh         # Shell script to execute the entire pipeline
└── LICENSE                 # MIT License
```

## Setup and Installation

1.  **Clone the repository:**
    ```sh
    git clone https://github.com/sid-2672/end-to-end-sentiment-analysis-dashboard.git
    cd end-to-end-sentiment-analysis-dashboard
    ```

2.  **Create and activate a virtual environment (recommended):**
    ```sh
    python3 -m venv venv
    source venv/bin/activate
    ```

3.  **Install the required dependencies:**
    ```sh
    pip install -r requirements.txt
    ```
4.  **Download SpaCy Model**: The preprocessing script will attempt to download the `en_core_web_sm` model automatically. If you encounter issues, you can download it manually:
    ```sh
    python -m spacy download en_core_web_sm
    ```

## How to Run

This project includes a convenient shell script to automate the entire process from data preparation to launching the application.

### Automated Pipeline Execution

Simply run the `run_pipeline.sh` script. This will:
1.  Download and preprocess the IMDB dataset.
2.  Train the Naive Bayes and Logistic Regression models.
3.  Train the LSTM (RNN) model.
4.  Fine-tune the DistilBERT (Transformer) model.
5.  Launch the Streamlit dashboard.

```sh
bash run_pipeline.sh
```
**Note**: Training the Transformer model (`train_transformer.py`) can be time-consuming and computationally intensive, especially without a GPU.

### Manual Step-by-Step Execution

If you prefer to run each step manually, execute the following commands in order:

1.  **Preprocess Data**:
    ```sh
    python src/preprocessing.py
    ```
2.  **Train Classical Models**:
    ```sh
    python src/train_classical.py
    ```
3.  **Train RNN Model**:
    ```sh
    python src/train_rnn.py
    ```
4.  **Train Transformer Model**:
    ```sh
    python src/train_transformer.py
    ```
5.  **Launch the Dashboard**:
    ```sh
    streamlit run dashboard/app.py
    ```
You can access the dashboard in your browser at `http://localhost:8501`.

## Usage

Once the dashboard is running:

1.  Use the sidebar to select the model you want to use for analysis (`Logistic Regression`, `Naive Bayes`, `LSTM (RNN)`, or `DistilBERT (Transformer)`).
2.  Enter a piece of text (e.g., a movie review) into the text area.
3.  Click the **"Analyze Sentiment"** button.
4.  The dashboard will display the predicted sentiment (Positive/Negative) and a confidence score.
5.  Depending on the model, an explainability chart might be displayed (e.g., feature importance for Logistic Regression).
6.  Scroll down to see a bar chart comparing the accuracy of all trained models.

## Configuration

Key parameters such as file paths, model names, and training hyperparameters (e.g., `EPOCHS`, `BATCH_SIZE`, `LEARNING_RATE`) can be modified in the `config.py` file.

## License

This project is licensed under the MIT License. See the [LICENSE](LICENSE) file for details.
