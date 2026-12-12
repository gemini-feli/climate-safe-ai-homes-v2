import chromadb
from sentence_transformers import SentenceTransformer


# Load embedding model
embedding_model = SentenceTransformer(
    "all-MiniLM-L6-v2"
)


# Connect to ChromaDB
client = chromadb.PersistentClient(
    path="./chroma_db"
)

collection = client.get_collection(
    name="climanest_knowledge"
)


# Ask question
question = input("\nQuestion: ")


# Create question embedding
question_embedding = embedding_model.encode(
    question,
    normalize_embeddings=True
).tolist()


# Search
results = collection.query(
    query_embeddings=[question_embedding],
    n_results=3,
    include=[
        "documents",
        "metadatas",
        "distances"
    ]
)


# Display results
print("\n" + "=" * 60)
print("RETRIEVAL RESULTS")
print("=" * 60)


for i in range(len(results["documents"][0])):

    document = results["documents"][0][i]

    source = results["metadatas"][0][i]["source"]

    distance = results["distances"][0][i]

    print(f"\nResult {i + 1}")
    print("-" * 60)

    print(f"Source   : {source}")
    print(f"Distance : {distance:.4f}")

    print("\nContent:")
    print(document)