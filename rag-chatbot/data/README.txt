ClimaNest RAG document pack

CONTENTS
The data/ folder contains eight plain-text documents for a local climate and home-safety RAG chatbot.

INSTALL
1. Back up your existing C:\climanest_chatbot\data folder.
2. Extract the ZIP.
3. Copy the .txt files from the ZIP's data folder into C:\climanest_chatbot\data.
4. Keep your existing documents too, unless you intentionally want to replace them.
5. Run from your project folder with the virtual environment activated:
   python ingest.py
   python rag_chatbot.py

NOTES
- These are curated summaries of general guidance, not official documents verbatim.
- Source URLs are included inside each file for traceability.
- Some sources are US-based and are used for general hazard principles; local Indian authority instructions take priority for an India-based deployment.
- Static files do not provide live weather or alerts.
- Review the documents and their source URLs before production use. Check for updates periodically.
- If your ingestion script deletes and rebuilds the collection, it will index all supported .txt files in the data folder, including your existing documents.
