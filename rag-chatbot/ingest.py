import os
import chromadb
from sentence_transformers import SentenceTransformer


# ==========================================
# 1. Load embedding model
# ==========================================

print("Loading embedding model...")

embedding_model = SentenceTransformer(
    "all-MiniLM-L6-v2"
)


# ==========================================
# 2. Create ChromaDB
# ==========================================

client = chromadb.PersistentClient(
    path="./chroma_db"
)

# Delete old collection
try:
    client.delete_collection(
        name="climanest_knowledge"
    )
except Exception:
    pass


# Create collection using cosine distance
collection = client.create_collection(
    name="climanest_knowledge",
    metadata={
        "hnsw:space": "cosine"
    }
)


# ==========================================
# 3. Chunking function
# ==========================================

def create_chunks(text, chunk_size=500, overlap=50):

    words = text.split()

    chunks = []

    start = 0

    while start < len(words):

        end = start + chunk_size

        chunk = " ".join(
            words[start:end]
        )

        chunks.append(chunk)

        start += chunk_size - overlap

    return chunks


# ==========================================
# 4. Read documents
# ==========================================

data_folder = "./data"

all_chunks = []
all_metadatas = []
all_ids = []

counter = 0


for filename in os.listdir(data_folder):

    if filename.endswith(".txt") and filename.lower() != "readme.txt":

        filepath = os.path.join(
            data_folder,
            filename
        )

        print(f"Processing: {filename}")

        with open(
            filepath,
            "r",
            encoding="utf-8"
        ) as file:

            text = file.read()

        chunks = create_chunks(text)

        for chunk_number, chunk in enumerate(chunks):

            all_chunks.append(chunk)

            all_metadatas.append({
                "source": filename,
                "chunk": chunk_number
            })

            all_ids.append(
                f"chunk_{counter}"
            )

            counter += 1


# ==========================================
# 5. Create normalized embeddings
# ==========================================

print("\nCreating embeddings...")

embeddings = embedding_model.encode(
    all_chunks,
    normalize_embeddings=True,
    show_progress_bar=True
).tolist()


# ==========================================
# 6. Store in ChromaDB
# ==========================================

collection.add(
    ids=all_ids,
    documents=all_chunks,
    embeddings=embeddings,
    metadatas=all_metadatas
)


# ==========================================
# 7. Summary
# ==========================================

print("\n" + "=" * 50)
print("RAG KNOWLEDGE BASE CREATED")
print("=" * 50)

print(
    f"Documents processed: "
    f"{len([f for f in os.listdir(data_folder) if f.endswith('.txt')])}"
)

print(
    f"Chunks created: {len(all_chunks)}"
)