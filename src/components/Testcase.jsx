import React,{useEffect,useState} from 'react'

function Testcase(props) {
    const [data, setData] = useState([]);
    useEffect(() => {
        fetch('https://jsonplaceholder.typicode.com/todos/')
        .then(response => response.json())

        .then(data => setData(data))
        props.getdata('child data');
    }, [])
  return (
    <div>
        <h1>Testcase</h1>
        <p>{props.data}</p>
        {data.map((result)=>{
            return <div key={result.id}>
                <li>{result.id}</li   >
                <p>{result.title}</p>
                <p>{result.userId}</p>
                
            </div>
        })}
    </div>
  )
}

export default Testcase