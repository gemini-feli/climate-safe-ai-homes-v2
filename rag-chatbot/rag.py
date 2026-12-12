import chromadb
from sentence_transformers import SentenceTransformer


# ---------------------------------
# 1. Load embedding model
# ---------------------------------

print("Loading embedding model...")

embedding_model = SentenceTransformer(
    "all-MiniLM-L6-v2"
)


# ---------------------------------
# 2. Connect to existing ChromaDB
# ---------------------------------

client = chromadb.PersistentClient(
    path="./chroma_db"
)

collection = client.get_collection(
    name="climanest_knowledge"
)


# ---------------------------------
# 3. Ask the user for a question
# ---------------------------------

question = input("\nAsk ClimaNest: ")


# ---------------------------------
# 4. Convert question into embedding
# ---------------------------------

question_embedding = embedding_model.encode(
    question
).tolist()


# ---------------------------------
# 5. Search ChromaDB
# ---------------------------------

results = collection.query(
    query_embeddings=[question_embedding],
    n_results=3
)


# ---------------------------------
# 6. Display retrieved information
# ---------------------------------

print("\n" + "=" * 60)
print("RETRIEVED INFORMATION")
print("=" * 60)

for i, document in enumerate(results["documents"][0]):

    source = results["metadatas"][0][i]["source"]

    print(f"\nResult {i + 1}")
    print(f"Source: {source}")
    print("-" * 60)
    print(document)